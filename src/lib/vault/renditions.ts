import "server-only";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { createOwnerClient } from "../owner/client";
import { attestVaultDocumentRendition } from "./attestation";
import { validateVaultUpload } from "./files";
import {
  isVaultDuplicate,
  vaultChecksum,
  verifyVaultUpload,
} from "./integrity";
import { isVaultUploadId, type VaultUploadOutcome } from "./upload";

type OwnerClient = ReturnType<typeof createOwnerClient>;

export const documentRenditionPresets = [
  "pdf-prepared-v1",
  "pdf-unchanged-v1",
] as const;
export type DocumentRenditionPreset = (typeof documentRenditionPresets)[number];

const sourceSchema = z.object({
  bucket: z.literal("eng-bz-originals"),
  path: z.string(),
  mime: z.literal("application/pdf"),
  bytes: z
    .number()
    .int()
    .positive()
    .max(20 * 1024 * 1024),
  checksum: z.string().regex(/^[0-9a-f]{64}$/),
  objectId: z.uuid(),
  version: z.string().min(1),
  renditions: z.array(
    z.object({
      id: z.uuid(),
      preset: z.enum(documentRenditionPresets),
      status: z.string(),
      validationState: z.string(),
      filename: z.string().nullable(),
    }),
  ),
});
export async function readVaultDocumentSource(
  client: OwnerClient,
  sourceId: string,
) {
  const result = await client.rpc("admin_vault_document_source", {
    p_source: sourceId,
  });
  const source = sourceSchema.safeParse(result.data);
  return !result.error && source.success ? source.data : null;
}

function outcomeFor(code?: string): VaultUploadOutcome {
  if (code === "42501" || code === "55000") return { state: "blocked" };
  if (code === "54000") return { state: "quota" };
  if (code === "23505") return { state: "conflict" };
  return { state: "unavailable" };
}

export async function storeVaultDocumentRendition(
  client: OwnerClient,
  input: {
    readonly bytes: Uint8Array;
    readonly filename: string;
    readonly declaredMime: string;
    readonly sourceId: string;
    readonly preset: string;
    readonly uploadId?: string;
  },
): Promise<VaultUploadOutcome> {
  const key = process.env.ENG_BZ_VAULT_PROCESSING_KEY;
  if (!key || !/^[0-9a-f]{64}$/.test(key)) return { state: "unavailable" };
  if (
    !documentRenditionPresets.includes(input.preset as DocumentRenditionPreset)
  )
    return { state: "invalid", issue: "type" };

  const checked = validateVaultUpload({
    bytes: input.bytes,
    filename: input.filename,
    declaredMime: input.declaredMime,
    kind: "document",
  });
  if (!checked.ok) return { state: "invalid", issue: checked.issue };
  const { file } = checked;
  if (file.mime !== "application/pdf")
    return { state: "invalid", issue: "type" };

  const source = await readVaultDocumentSource(client, input.sourceId);
  if (!source) return { state: "blocked" };

  const current = await client.auth.getClaims();
  if (current.error || !current.data?.claims) return { state: "unavailable" };
  const { sub: user, session_id: session } = current.data.claims;
  if (!isVaultUploadId(user) || !isVaultUploadId(session))
    return { state: "blocked" };

  const id = input.uploadId?.toLowerCase() ?? randomUUID();
  const path = `${user}/${id}.pdf`;
  const digest = vaultChecksum(input.bytes);
  const storage = client.storage.from("eng-bz-shared-documents");
  const upload = await storage.upload(path, input.bytes, {
    contentType: "application/pdf",
    cacheControl: "0",
    upsert: false,
  });
  if (upload.error && !isVaultDuplicate(upload.error))
    return { state: "unavailable" };

  const before = await storage.info(path);
  if (before.error || !before.data.id || !before.data.version)
    return { state: "unavailable" };
  const stored = await storage.download(path);
  if (stored.error || !stored.data) return { state: "unavailable" };
  if (
    !(await verifyVaultUpload(stored.data, {
      mime: file.mime,
      byteSize: file.byteSize,
      checksum: digest,
    }))
  ) {
    return { state: "conflict" };
  }
  const after = await storage.info(path);
  if (after.error) return { state: "unavailable" };
  if (
    before.data.id !== after.data.id ||
    before.data.version !== after.data.version
  )
    return { state: "conflict" };

  const rendition = {
    p_id: id,
    p_source: input.sourceId,
    p_source_object: source.objectId,
    p_source_version: source.version,
    p_preset: input.preset,
    p_object: after.data.id,
    p_version: after.data.version,
    p_sha256: digest,
    p_bytes: file.byteSize,
    p_filename: file.displayName,
  };
  const result = await client.rpc(
    "admin_vault_register_document_rendition",
    attestVaultDocumentRendition(key, { user, session }, rendition),
  );
  if (result.error) return outcomeFor(result.error.code);
  return { state: "uploaded", id: result.data };
}

import "server-only";

import { randomUUID } from "node:crypto";
import type { createOwnerClient } from "../owner/client";
import { attestVaultUpload } from "./attestation";
import { validateVaultUpload, type VaultIssue, type VaultKind } from "./files";
import { decodeVaultImage, isVaultImageMime } from "./images";
import { vaultChecksum, verifyVaultUpload } from "./integrity";

type OwnerClient = ReturnType<typeof createOwnerClient>;

export type VaultUploadOutcome =
  | { readonly state: "uploaded"; readonly id: string }
  | { readonly state: "invalid"; readonly issue: VaultIssue }
  | { readonly state: "blocked" }
  | { readonly state: "quota" }
  | { readonly state: "conflict" }
  | { readonly state: "unavailable" };

function outcomeFor(code?: string): VaultUploadOutcome {
  if (code === "42501" || code === "55000") return { state: "blocked" };
  if (code === "54000") return { state: "quota" };
  if (code === "23505") return { state: "conflict" };
  return { state: "unavailable" };
}

function isDuplicate(error: { status?: number; statusCode?: string } | null) {
  return (
    error?.status === 409 ||
    error?.statusCode === "409" ||
    error?.statusCode === "Duplicate" ||
    error?.statusCode === "ResourceAlreadyExists"
  );
}

export function isVaultUploadId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

export async function storeVaultUpload(
  client: OwnerClient,
  input: {
    readonly bytes: Uint8Array;
    readonly filename: string;
    readonly declaredMime: string;
    readonly kind: VaultKind;
    readonly uploadId?: string;
  },
): Promise<VaultUploadOutcome> {
  const signingKey = process.env.ENG_BZ_VAULT_PROCESSING_KEY;
  if (!signingKey || !/^[0-9a-f]{64}$/.test(signingKey))
    return { state: "unavailable" };
  const checked = validateVaultUpload(input);
  if (!checked.ok) return { state: "invalid", issue: checked.issue };
  const { file } = checked;
  if (
    isVaultImageMime(file.mime) &&
    !(await decodeVaultImage(input.bytes, file.mime, file))
  ) {
    return { state: "invalid", issue: "signature" };
  }

  const current = await client.auth.getClaims();
  if (current.error || !current.data?.claims) return { state: "unavailable" };
  const { sub: user, session_id: session } = current.data.claims;
  if (!isVaultUploadId(user) || !isVaultUploadId(session))
    return { state: "blocked" };

  // A caller-supplied id makes retrying the same logical upload idempotent:
  // the deterministic path is reused and finalize returns the existing row.
  const id = input.uploadId?.toLowerCase() ?? randomUUID();
  const bucket =
    input.kind === "portrait" ? "eng-bz-portraits" : "eng-bz-originals";
  const path = `${user}/${id}.${file.extension}`;
  const digest = vaultChecksum(input.bytes);

  const storage = client.storage.from(bucket);
  const upload = await storage.upload(path, input.bytes, {
    contentType: file.mime,
    cacheControl: "0",
    upsert: false,
  });
  if (upload.error && !isDuplicate(upload.error))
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

  const asset = {
    p_id: id,
    p_kind: input.kind,
    p_bucket: bucket,
    p_object_path: path,
    p_mime_type: file.mime,
    p_byte_size: file.byteSize,
    p_checksum_sha256: digest,
    p_original_filename: file.displayName,
    p_width: file.width ?? undefined,
    p_height: file.height ?? undefined,
  };
  const result = await client.rpc(
    "admin_vault_finalize_attested",
    attestVaultUpload(signingKey, { user, session }, after.data, asset),
  );
  // Another request can finalize the same path, even when this call fails.
  // Leave unmatched objects in the Storage usage totals for reconciliation.
  if (result.error) return outcomeFor(result.error.code);
  return { state: "uploaded", id: result.data };
}

import "server-only";

import { createHash, randomUUID } from "node:crypto";
import type { createOwnerClient } from "../owner/client";
import { validateVaultUpload, type VaultIssue, type VaultKind } from "./files";
import { decodeVaultImage, isVaultImageMime } from "./images";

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

// Only a rejection with a known SQLSTATE proves the new object was not
// recorded. Ambiguous failures leave the object in place so a retry can reuse
// it instead of losing the bytes or deleting another attempt's object.
const definitiveRejection = new Set([
  "22023",
  "42501",
  "54000",
  "55000",
  "P0001",
]);

function isDuplicate(error: { statusCode?: string } | null) {
  return error?.statusCode === "409";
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
  const checked = validateVaultUpload(input);
  if (!checked.ok) return { state: "invalid", issue: checked.issue };
  const { file } = checked;
  if (
    isVaultImageMime(file.mime) &&
    !(await decodeVaultImage(input.bytes, file.mime))
  ) {
    return { state: "invalid", issue: "signature" };
  }

  const current = await client.auth.getUser();
  if (current.error || !current.data.user) return { state: "unavailable" };

  // A caller-supplied id makes retrying the same logical upload idempotent:
  // the deterministic path is reused and finalize returns the existing row.
  const id = input.uploadId ?? randomUUID();
  const bucket =
    input.kind === "portrait" ? "eng-bz-portraits" : "eng-bz-originals";
  const path = `${current.data.user.id}/${id}.${file.extension}`;
  const digest = createHash("sha256").update(input.bytes).digest("hex");

  const upload = await client.storage.from(bucket).upload(path, input.bytes, {
    contentType: file.mime,
    cacheControl: "0",
    upsert: false,
  });
  if (upload.error && !isDuplicate(upload.error))
    return { state: "unavailable" };

  const result = await client.rpc("admin_vault_create_asset", {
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
  });
  if (result.error) {
    // Remove the object only when this attempt created it and the database
    // definitively rejected the metadata row. A duplicate path or an unknown
    // error may belong to a concurrent or earlier attempt and is preserved.
    if (!upload.error && definitiveRejection.has(result.error.code ?? "")) {
      await client.storage.from(bucket).remove([path]);
    }
    return outcomeFor(result.error.code);
  }
  return { state: "uploaded", id: result.data };
}

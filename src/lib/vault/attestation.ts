import { createHmac } from "node:crypto";
import type { VaultKind } from "./files";

type Upload = {
  p_id: string;
  p_kind: VaultKind;
  p_bucket: string;
  p_object_path: string;
  p_mime_type: string;
  p_byte_size: number;
  p_checksum_sha256: string;
  p_original_filename: string;
  p_width?: number;
  p_height?: number;
};

export function attestVaultUpload(
  key: string,
  identity: { user: string; session: string },
  object: { id: string; version: string },
  upload: Upload,
  issuedAt = Math.floor(Date.now() / 1000),
) {
  // Match PostgreSQL's jsonb array representation for these scalar values.
  const fields = [
    "vault.upload.v1",
    identity.user,
    identity.session,
    upload.p_id,
    upload.p_kind,
    upload.p_bucket,
    upload.p_object_path,
    upload.p_mime_type,
    upload.p_byte_size,
    upload.p_checksum_sha256,
    upload.p_original_filename,
    upload.p_width ?? null,
    upload.p_height ?? null,
    object.id,
    object.version,
    issuedAt,
  ];
  const payload = `[${fields.map((field) => JSON.stringify(field)).join(", ")}]`;
  return {
    ...upload,
    p_storage_id: object.id,
    p_storage_version: object.version,
    p_issued_at: issuedAt,
    p_proof: createHmac("sha256", Buffer.from(key, "hex"))
      .update(payload)
      .digest("hex"),
  };
}

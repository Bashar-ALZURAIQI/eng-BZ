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

function sign(key: string, fields: (string | number | null)[]) {
  // Match PostgreSQL's jsonb array representation for these scalar values.
  const payload = `[${fields.map((field) => JSON.stringify(field)).join(", ")}]`;
  return createHmac("sha256", Buffer.from(key, "hex"))
    .update(payload)
    .digest("hex");
}

export function attestCvExport(
  key: string,
  identity: { user: string; session: string },
  pdf: {
    p_profile: string;
    p_revision: string;
    p_asset: string;
    p_object: string;
    p_version: string;
    p_sha256: string;
    p_bytes: number;
  },
  issued = Math.floor(Date.now() / 1000),
) {
  return {
    ...pdf,
    p_issued: issued,
    p_proof: sign(key, [
      "cv.export.pdf.v1",
      identity.user,
      identity.session,
      pdf.p_profile,
      pdf.p_revision,
      pdf.p_asset,
      pdf.p_object,
      pdf.p_version,
      pdf.p_sha256,
      pdf.p_bytes,
      issued,
    ]),
  };
}

export function attestVaultUpload(
  key: string,
  identity: { user: string; session: string },
  object: { id: string; version: string },
  upload: Upload,
  issuedAt = Math.floor(Date.now() / 1000),
) {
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
  return {
    ...upload,
    p_storage_id: object.id,
    p_storage_version: object.version,
    p_issued_at: issuedAt,
    p_proof: sign(key, fields),
  };
}

type Derivative = {
  p_source: string;
  p_source_object: string;
  p_source_version: string;
  p_object: string;
  p_version: string;
  p_sha256: string;
  p_bytes: number;
  p_width: number;
  p_height: number;
};

export function attestVaultDerivative(
  key: string,
  identity: { user: string; session: string },
  derivative: Derivative,
  issuedAt = Math.floor(Date.now() / 1000),
) {
  const fields = [
    "vault.webp-1600-v1",
    identity.user,
    identity.session,
    derivative.p_source,
    derivative.p_source_object,
    derivative.p_source_version,
    derivative.p_object,
    derivative.p_version,
    derivative.p_sha256,
    derivative.p_bytes,
    derivative.p_width,
    derivative.p_height,
    issuedAt,
  ];
  return { ...derivative, p_issued: issuedAt, p_proof: sign(key, fields) };
}

type DocumentRendition = {
  p_id: string;
  p_source: string;
  p_source_object: string;
  p_source_version: string;
  p_preset: string;
  p_object: string;
  p_version: string;
  p_sha256: string;
  p_bytes: number;
  p_filename: string;
};

export function attestVaultDocumentRendition(
  key: string,
  identity: { user: string; session: string },
  rendition: DocumentRendition,
  issuedAt = Math.floor(Date.now() / 1000),
) {
  const fields = [
    "vault.pdf-rendition-v1",
    identity.user,
    identity.session,
    rendition.p_id,
    rendition.p_source,
    rendition.p_source_object,
    rendition.p_source_version,
    rendition.p_preset,
    rendition.p_object,
    rendition.p_version,
    rendition.p_sha256,
    rendition.p_bytes,
    rendition.p_filename,
    issuedAt,
  ];
  return { ...rendition, p_issued: issuedAt, p_proof: sign(key, fields) };
}

import "server-only";

import { z } from "zod";
import type { createOwnerClient } from "../owner/client";
import { privateCache } from "../owner/policy";

type OwnerClient = ReturnType<typeof createOwnerClient>;

export const vaultDeliveryHeaders = {
  "Cache-Control": privateCache,
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'none'; sandbox",
};

const deliveryMime = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
} as const;

export type VaultDeliveryMime = keyof typeof deliveryMime;

export function isDeliveryMime(value: string): value is VaultDeliveryMime {
  return value in deliveryMime;
}

export function isPreviewMime(value: string) {
  return (
    value === "image/png" || value === "image/jpeg" || value === "image/webp"
  );
}

// Header values must never carry CR/LF. The database already rejects control
// characters in original filenames; sanitize again at the response boundary.
export function vaultContentDisposition(
  filename: string | null,
  inline: boolean,
) {
  const cleaned = (filename ?? "vault-file")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/["\\]/g, "_")
    .slice(0, 180);
  const fallback = /^[\x20-\x7e]+$/.test(cleaned) ? cleaned : "vault-file";
  return `${inline ? "inline" : "attachment"}; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(cleaned || "vault-file")}`;
}

const deliverySchema = z.object({
  bucket: z.enum([
    "eng-bz-originals",
    "eng-bz-portraits",
    "eng-bz-public-media",
    "eng-bz-shared-documents",
  ]),
  path: z.string().min(1),
  mimeType: z.string(),
  filename: z.string().nullable(),
});

export type VaultObject = {
  readonly bytes: Uint8Array;
  readonly mime: VaultDeliveryMime;
  readonly filename: string | null;
};

// Fetch bytes through the authenticated owner client. Signed URLs are avoided
// so object paths never appear in a response body, header or redirect.
export async function loadVaultObject(
  client: OwnerClient,
  id: string,
): Promise<VaultObject | null> {
  const result = await client.rpc("admin_vault_delivery", { p_id: id });
  if (result.error || result.data === null) return null;
  const parsed = deliverySchema.safeParse(result.data);
  if (!parsed.success || !isDeliveryMime(parsed.data.mimeType)) return null;
  const { bucket, path, mimeType, filename } = parsed.data;

  const file = await client.storage.from(bucket).download(path);
  if (!file.data || file.error) return null;
  if (!isDeliveryMime(file.data.type) || file.data.type !== mimeType)
    return null;
  const bytes = new Uint8Array(await file.data.arrayBuffer());
  return { bytes, mime: file.data.type, filename };
}

import "server-only";

import { z } from "zod";
import type { createOwnerClient } from "../owner/client";
import { attestVaultDerivative } from "./attestation";
import { renderVaultWebp } from "./images";
import {
  isVaultDuplicate,
  vaultChecksum,
  verifyVaultUpload,
} from "./integrity";

type OwnerClient = ReturnType<typeof createOwnerClient>;
const sourceSchema = z.object({
  bucket: z.enum(["eng-bz-originals", "eng-bz-portraits"]),
  path: z.string(),
  mime: z.enum(["image/jpeg", "image/png", "image/webp"]),
  bytes: z
    .number()
    .int()
    .positive()
    .max(15 * 1024 * 1024),
  checksum: z.string().regex(/^[0-9a-f]{64}$/),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  objectId: z.uuid(),
  version: z.string().min(1),
  derivativeId: z.uuid(),
  registered: z.boolean(),
});
const uuid = z.uuid();

export async function readVaultDerivativeSource(
  client: OwnerClient,
  sourceId: string,
) {
  const result = await client.rpc("admin_vault_derivative_source", {
    p_source: sourceId,
  });
  const source = sourceSchema.safeParse(result.data);
  return !result.error && source.success ? source.data : null;
}

export async function persistVaultDerivative(
  client: OwnerClient,
  sourceId: string,
) {
  const key = process.env.ENG_BZ_VAULT_PROCESSING_KEY;
  if (!key || !/^[0-9a-f]{64}$/.test(key)) return "unavailable";

  const source = await readVaultDerivativeSource(client, sourceId);
  if (!source) return "invalid";
  if (source.registered) return "saved";
  const auth = await client.auth.getClaims();
  const user = uuid.safeParse(auth.data?.claims.sub);
  const session = uuid.safeParse(auth.data?.claims.session_id);
  if (auth.error || !user.success || !session.success) return "blocked";
  const original = await client.storage
    .from(source.bucket)
    .download(source.path);
  if (original.error || !original.data) return "unavailable";
  if (original.data.size !== source.bytes || original.data.type !== source.mime)
    return "conflict";
  const originalBytes = new Uint8Array(await original.data.arrayBuffer());
  if (vaultChecksum(originalBytes) !== source.checksum) return "conflict";
  const rendered = await renderVaultWebp(originalBytes, source.mime, source);
  if (!rendered || rendered.data.length > 3 * 1024 * 1024) return "invalid";

  const target = client.storage.from("eng-bz-public-media");
  const path = `${user.data}/${source.derivativeId}.webp`;
  const output = await target.upload(path, rendered.data, {
    contentType: "image/webp",
    cacheControl: "0",
    upsert: false,
  });
  if (output.error && !isVaultDuplicate(output.error)) return "unavailable";
  const before = await target.info(path);
  if (before.error || !before.data.id || !before.data.version)
    return "unavailable";
  const stored = await target.download(path);
  if (stored.error || !stored.data) return "unavailable";
  const checksum = vaultChecksum(rendered.data);
  if (
    !(await verifyVaultUpload(stored.data, {
      mime: "image/webp",
      byteSize: rendered.data.length,
      checksum,
    }))
  )
    return "conflict";
  const after = await target.info(path);
  if (after.error) return "unavailable";
  if (
    before.data.id !== after.data.id ||
    before.data.version !== after.data.version
  )
    return "conflict";

  const proof = attestVaultDerivative(
    key,
    { user: user.data, session: session.data },
    {
      p_source: sourceId,
      p_source_object: source.objectId,
      p_source_version: source.version,
      p_object: after.data.id,
      p_version: after.data.version,
      p_sha256: checksum,
      p_bytes: rendered.data.length,
      p_width: rendered.info.width,
      p_height: rendered.info.height,
    },
  );
  const result = await client.rpc("admin_vault_register_derivative", proof);
  if (result.error?.code === "23505") return "conflict";
  if (result.error?.code === "42501" || result.error?.code === "55000")
    return "blocked";
  if (result.error?.code === "54000") return "invalid";
  return result.error ? "unavailable" : "saved";
}

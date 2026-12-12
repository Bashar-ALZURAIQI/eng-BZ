import "server-only";

import { z } from "zod";
import type { createOwnerClient } from "../owner/client";
import { verifyVaultUpload } from "../vault/integrity";

const reference = z.object({
  bucket: z.literal("eng-bz-public-media"),
  path: z.string(),
  size: z
    .number()
    .int()
    .positive()
    .max(5 * 1024 * 1024),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});

export async function cvPhoto(
  client: ReturnType<typeof createOwnerClient>,
  portrait: string,
) {
  const input = await client.rpc("cv_portrait", { p_asset: portrait });
  const found = reference.safeParse(input.data);
  if (input.error || !found.success) return null;
  const { bucket, path, size, sha256 } = found.data;
  const stored = await client.storage.from(bucket).download(path);
  if (
    stored.error ||
    !(await verifyVaultUpload(stored.data, {
      mime: "image/webp",
      byteSize: size,
      checksum: sha256,
    }))
  )
    return null;
  return `data:image/webp;base64,${Buffer.from(await stored.data.arrayBuffer()).toString("base64")}`;
}

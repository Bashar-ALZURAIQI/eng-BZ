import sharp from "sharp";

const imageFormats = new Map([
  ["image/jpeg", "jpeg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

export function isVaultImageMime(mime: string) {
  return imageFormats.has(mime);
}

export async function decodeVaultImage(
  bytes: Uint8Array,
  mime: string,
  expected?: { width: number | null; height: number | null },
) {
  const format = imageFormats.get(mime);
  if (!format || bytes.byteLength > 15 * 1024 * 1024) return null;

  try {
    const image = sharp(bytes, {
      failOn: "warning",
      limitInputPixels: 24_000_000,
      sequentialRead: true,
    }).timeout({ seconds: 5 });
    const metadata = await image.metadata();
    if (
      metadata.format !== format ||
      (metadata.pages ?? 1) !== 1 ||
      metadata.width < (expected ? 16 : 1) ||
      metadata.height < (expected ? 16 : 1) ||
      metadata.width > 8192 ||
      metadata.height > 8192 ||
      (expected &&
        (metadata.width !== expected.width ||
          metadata.height !== expected.height))
    ) {
      return null;
    }

    // Reading statistics forces full pixel decoding, including image data
    // a header-only check or a downsampled decode might skip.
    await image.stats();
    return image;
  } catch {
    return null;
  }
}

export async function renderVaultPreview(bytes: Uint8Array, mime: string) {
  return (await renderVaultWebp(bytes, mime))?.data ?? null;
}

export async function renderVaultWebp(
  bytes: Uint8Array,
  mime: string,
  expected?: { width: number; height: number },
) {
  const image = await decodeVaultImage(bytes, mime, expected);
  if (!image) return null;

  try {
    return await image
      .autoOrient()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    return null;
  }
}

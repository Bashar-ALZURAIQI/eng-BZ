import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import {
  decodeVaultImage,
  renderVaultPreview,
} from "../src/lib/vault/images.ts";

const create = {
  width: 32,
  height: 24,
  channels: 4,
  background: { r: 20, g: 80, b: 140, alpha: 0.5 },
};

test("Vault decodes each accepted format and rejects mismatched or truncated data", async () => {
  for (const format of ["png", "jpeg", "webp"]) {
    const image = await sharp({ create }).toFormat(format).toBuffer();
    assert.ok(await decodeVaultImage(image, `image/${format}`));
    assert.equal(await decodeVaultImage(image, "image/gif"), null);
    assert.equal(
      await decodeVaultImage(image.subarray(0, 48), `image/${format}`),
      null,
    );
  }
});

test("Vault preview applies orientation and strips source metadata", async () => {
  const source = await sharp({ create })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  const preview = await renderVaultPreview(source, "image/jpeg");
  assert.ok(preview);
  const info = await sharp(preview).metadata();
  assert.equal(info.format, "webp");
  assert.equal(info.width, 24);
  assert.equal(info.height, 32);
  assert.equal(info.exif, undefined);
  assert.equal(info.icc, undefined);
});

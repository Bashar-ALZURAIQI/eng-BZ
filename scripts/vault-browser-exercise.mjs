import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";

export async function exerciseVaultUpload({
  context,
  origin,
  ownerId,
  service,
  sql,
}) {
  const id = randomUUID();
  const bucket = "eng-bz-originals";
  const path = `${ownerId}/${id}.png`;
  const png = (background) =>
    sharp({ create: { width: 32, height: 32, channels: 4, background } })
      .png({ compressionLevel: 0 })
      .toBuffer();
  const original = await png("#33445588");
  const replacement = await png("#22334488");
  assert.equal(replacement.length, original.length);

  const post = (buffer) =>
    context.request.post(`${origin}/api/owner/vault`, {
      headers: {
        origin,
        "sec-fetch-site": "same-origin",
        "x-vault-upload-id": id,
      },
      multipart: {
        kind: "image",
        file: { name: "synthetic-vault.png", mimeType: "image/png", buffer },
      },
    });

  try {
    const corrupt = await post(original.subarray(0, 33));
    assert.equal(corrupt.status(), 415, "Reject the truncated PNG");

    const responses = await Promise.all([post(original), post(original)]);
    for (const response of responses) {
      assert.equal(
        response.status(),
        201,
        "Identical concurrent uploads succeed",
      );
      assert.deepEqual(await response.json(), { state: "uploaded", id });
    }
    assert.equal(
      (await post(replacement)).status(),
      409,
      "Reject different stored bytes",
    );
    assert.equal(
      (await post(original)).status(),
      201,
      "Retry the original after a conflict",
    );
    assert.equal(
      sql(`select checksum_sha256 from app.media_asset where id='${id}'`),
      createHash("sha256").update(original).digest("hex"),
    );

    const preview = await context.request.get(
      `${origin}/api/owner/vault/${id}/preview`,
    );
    assert.equal(preview.status(), 200);
    assert.equal(preview.headers()["content-type"], "image/webp");
    assert.match(preview.headers()["cache-control"], /private.*no-store/);
    const previewImage = await sharp(await preview.body()).metadata();
    assert.equal(previewImage.hasAlpha, true);

    const download = await context.request.get(
      `${origin}/api/owner/vault/${id}/download`,
    );
    assert.equal(download.status(), 200);
    assert.match(download.headers()["content-disposition"], /^attachment;/);
    assert.deepEqual(await download.body(), original);
  } finally {
    const removed = await service.storage.from(bucket).remove([path]);
    assert.ok(!removed.error, "Remove the synthetic Storage object");
    sql(
      `begin; delete from app.audit_event where entity_id='${id}'; delete from app.media_asset where id='${id}'; commit;`,
    );
    assert.equal(
      sql(
        `select count(*) from storage.objects where bucket_id='${bucket}' and name='${path}'`,
      ),
      "0",
    );
  }
  console.log(
    "Live AAL2 Vault upload, corrupt rejection, duplicate retries, byte integrity, transparent WebP preview, original download and cleanup passed.",
  );
}

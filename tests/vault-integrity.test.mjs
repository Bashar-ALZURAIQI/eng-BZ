import assert from "node:assert/strict";
import { test } from "node:test";
import {
  vaultChecksum,
  verifyVaultUpload,
} from "../src/lib/vault/integrity.ts";

test("upload finalization checks stored MIME, size, and digest independently", async () => {
  const bytes = Buffer.from("synthetic");
  const mime = "image/webp";
  const expected = {
    mime,
    byteSize: bytes.length,
    checksum: vaultChecksum(bytes),
  };

  assert.equal(
    await verifyVaultUpload(new Blob([bytes], { type: mime }), expected),
    true,
  );
  for (const stored of [
    new Blob(["different"], { type: mime }),
    new Blob(["short"], { type: mime }),
    new Blob([bytes], { type: "image/png" }),
  ]) {
    assert.equal(await verifyVaultUpload(stored, expected), false);
  }
});

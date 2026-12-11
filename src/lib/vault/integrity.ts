import { createHash } from "node:crypto";

export function vaultChecksum(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

export async function verifyVaultUpload(
  stored: Blob,
  expected: { mime: string; byteSize: number; checksum: string },
) {
  return (
    stored.type === expected.mime &&
    stored.size === expected.byteSize &&
    vaultChecksum(new Uint8Array(await stored.arrayBuffer())) ===
      expected.checksum
  );
}

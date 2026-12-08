// Used only with randomly provisioned integration-test identities.
import { createHmac } from "node:crypto";
import assert from "node:assert/strict";

export function syntheticTotp(secret, time = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const character of secret.toUpperCase().replace(/=+$/, "")) {
    const index = alphabet.indexOf(character);
    assert.ok(index >= 0, "Invalid synthetic authenticator key");
    bits += index.toString(2).padStart(5, "0");
  }
  const key = Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)),
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 30_000)));
  const hash = createHmac("sha1", key).update(counter).digest();
  const offset = hash[hash.length - 1] & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(
    6,
    "0",
  );
}

export async function reachSyntheticAal2(client, checked, beforeVerification) {
  const factor = checked(
    await client.auth.mfa.enroll({
      factorType: "totp",
      issuer: "eng.BZ synthetic tests",
      friendlyName: `Synthetic ${crypto.randomUUID()}`,
    }),
    "enroll synthetic factor",
  );
  if (beforeVerification) await beforeVerification(factor);
  checked(
    await client.auth.mfa.challengeAndVerify({
      factorId: factor.id,
      code: syntheticTotp(factor.totp.secret),
    }),
    "verify synthetic factor",
  );
  const { claims } = checked(
    await client.auth.getClaims(),
    "verify synthetic AAL2 claims",
  );
  assert.equal(claims.aal, "aal2");
  return { factor, claims };
}

export function postgresClaims(claims) {
  for (const id of [claims.sub, claims.session_id]) {
    assert.match(id, /^[a-f0-9-]{36}$/);
  }
  assert.ok(claims.aal === "aal1" || claims.aal === "aal2");
  return JSON.stringify({
    sub: claims.sub,
    role: "authenticated",
    aal: claims.aal,
    session_id: claims.session_id,
  });
}

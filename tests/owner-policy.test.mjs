import assert from "node:assert/strict";
import test from "node:test";
import { readOwnerEnvironment } from "../src/lib/owner/environment.ts";
import { ownerCopy } from "../src/lib/owner/copy.ts";
import {
  factorChallenge,
  hasOwnerCookie,
  ownerPath,
  passwordChange,
  signInInput,
  trustedMutation,
} from "../src/lib/owner/policy.ts";

const origin = "https://owner.example.invalid";
const publicKey = `sb_publishable_${"f".repeat(24)}`;
const approvedRef = "dmzpwdivmcpdujscsnow";
const configured = {
  ENG_BZ_OWNER_AUTH_ENABLED: "true",
  ENG_BZ_AUTH_ORIGIN: origin,
  SUPABASE_URL: `https://${approvedRef}.supabase.co`,
  SUPABASE_PROJECT_REF: approvedRef,
  SUPABASE_ANON_KEY: publicKey,
};

test("owner runtime only accepts the enabled verified project and exact HTTPS origin", () => {
  assert.equal(readOwnerEnvironment(configured)?.secure, true);
  for (const patch of [
    { ENG_BZ_OWNER_AUTH_ENABLED: "false" },
    { ENG_BZ_AUTH_ORIGIN: origin + "/" },
    { ENG_BZ_AUTH_ORIGIN: "http://owner.example.invalid" },
    { ENG_BZ_AUTH_ORIGIN: "https://fake@example.invalid" },
    { SUPABASE_PROJECT_REF: "aaaaaaaaaaaaaaaaaaaa" },
    { SUPABASE_ANON_KEY: `sb_${"secret"}_${"a".repeat(24)}` },
  ])
    assert.equal(readOwnerEnvironment({ ...configured, ...patch }), null);

  const local = {
    ENG_BZ_OWNER_AUTH_ENABLED: "true",
    ENG_BZ_AUTH_LOCAL: "true",
    ENG_BZ_AUTH_ORIGIN: "http://127.0.0.1:3000",
    ENG_BZ_LOCAL_SUPABASE_URL: "http://127.0.0.1:54321",
    ENG_BZ_LOCAL_SUPABASE_ANON_KEY: publicKey,
  };
  assert.equal(readOwnerEnvironment(local)?.secure, false);
  const isolated = { ...local, ENG_BZ_AUTH_ISOLATE_LOCAL_COOKIE: "true" };
  const first = readOwnerEnvironment(isolated)?.cookieName;
  const second = readOwnerEnvironment({
    ...isolated,
    ENG_BZ_AUTH_ORIGIN: "http://127.0.0.1:3016",
  })?.cookieName;
  assert.equal(first, "eng-bz-owner-auth-local-3000");
  assert.equal(second, "eng-bz-owner-auth-local-3016");
  assert.equal(
    hasOwnerCookie([{ name: "eng-bz-owner-auth.0" }], second),
    false,
  );
  assert.equal(hasOwnerCookie([{ name: first + ".0" }], second), false);
  assert.equal(hasOwnerCookie([{ name: second + ".0" }], second), true);
  assert.equal(
    readOwnerEnvironment({
      ...configured,
      ENG_BZ_AUTH_ISOLATE_LOCAL_COOKIE: "true",
    })?.cookieName,
    "eng-bz-owner-auth",
  );
  for (const url of [
    "http://0.0.0.0:54321",
    "http://127.0.0.1:70000",
    "http://127.0.0.1:54321/login",
  ])
    assert.equal(
      readOwnerEnvironment({ ...local, ENG_BZ_LOCAL_SUPABASE_URL: url }),
      null,
    );
});

test("mutations require the exact origin and reject same-site and cross-site browsers", () => {
  assert.equal(
    trustedMutation(
      new Headers({ origin, "sec-fetch-site": "same-origin" }),
      origin,
    ),
    true,
  );
  for (const headers of [
    {},
    { origin: "null" },
    { origin: "https://other.example.invalid" },
    { origin, "sec-fetch-site": "cross-site" },
    { origin, "sec-fetch-site": "same-site" },
  ])
    assert.equal(trustedMutation(new Headers(headers), origin), false);
  assert.equal(ownerPath("ar", "mfa"), "/ar/owner/mfa");
  assert.equal(hasOwnerCookie([{ name: "eng-bz-owner-auth.0" }]), true);
  assert.equal(hasOwnerCookie([{ name: "eng-bz-owner-auth-forged" }]), false);
});

test("passwords and factor challenges are bounded and the current password must differ", () => {
  assert.equal(
    signInInput.safeParse({
      email: '"invalid"@example.invalid',
      password: "demo",
    }).success,
    false,
  );
  assert.equal(
    signInInput.safeParse({
      email: "test@example.invalid",
      password: "x".repeat(257),
    }).success,
    false,
  );
  assert.equal(
    factorChallenge.safeParse({ factorId: "not-a-uuid", code: "012345" })
      .success,
    false,
  );
  const challenge = {
    factorId: "42ebd42c-c5bb-4a14-be66-d3a606a4afb4",
    code: "012345",
  };
  assert.equal(factorChallenge.safeParse(challenge).success, true);
  assert.equal(
    factorChallenge.safeParse({ ...challenge, code: "<script>" }).success,
    false,
  );
  const password = "unique fictional text";
  assert.equal(
    passwordChange.safeParse({
      ...challenge,
      password,
      currentPassword: password,
      confirmation: password,
    }).success,
    false,
  );
  assert.equal(
    passwordChange.safeParse({
      ...challenge,
      password,
      currentPassword: "other fictional text",
      confirmation: password,
    }).success,
    true,
  );
});

test("security UI and event labels exist independently in EN, AR and TR", () => {
  for (const locale of ["ar", "tr"]) {
    assert.deepEqual(
      Object.keys(ownerCopy[locale]).sort(),
      Object.keys(ownerCopy.en).sort(),
    );
    assert.deepEqual(
      Object.keys(ownerCopy[locale].events).sort(),
      Object.keys(ownerCopy.en.events).sort(),
    );
    assert.notEqual(ownerCopy[locale].signIn, ownerCopy.en.signIn);
  }
});

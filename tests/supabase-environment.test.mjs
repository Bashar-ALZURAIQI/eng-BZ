import assert from "node:assert/strict";
import { test } from "node:test";
import {
  readSupabaseEnvironment,
  requireSupabaseEnvironment,
  SupabaseConfigurationError,
} from "../src/lib/supabase/environment.ts";

const projectRef = "abcdefghijklmnopqrst";
const validUrl = `https://${projectRef}.supabase.co`;
const validKey = "sb_publishable_abcdefghijklmnopqrstuvwxyz012345";

test("missing variables produce an explicit unconfigured result", () => {
  const result = readSupabaseEnvironment({});
  assert.equal(result.configured, false);
  assert.deepEqual(result.issues.map((issue) => issue.variable).sort(), [
    "SUPABASE_ANON_KEY",
    "SUPABASE_PROJECT_REF",
    "SUPABASE_URL",
  ]);
});

test("valid public values are accepted", () => {
  const result = readSupabaseEnvironment({
    SUPABASE_URL: validUrl,
    SUPABASE_PROJECT_REF: projectRef,
    SUPABASE_ANON_KEY: validKey,
  });
  assert.equal(result.configured, true);
  assert.equal(result.environment.url, validUrl);
  assert.equal(result.environment.anonKey, validKey);
});

test("non-HTTPS URLs are rejected", () => {
  const result = readSupabaseEnvironment({
    SUPABASE_URL: "http://localhost:54321",
    SUPABASE_PROJECT_REF: projectRef,
    SUPABASE_ANON_KEY: validKey,
  });
  assert.equal(result.configured, false);
  assert.equal(result.issues[0].variable, "SUPABASE_URL");
});

test("the URL must match the confirmed hosted project origin", () => {
  for (const url of [
    "https://zzzzzzzzzzzzzzzzzzzz.supabase.co",
    "https://example.invalid",
    `${validUrl}/rest/v1`,
    `https://user@${projectRef}.supabase.co`,
  ]) {
    const result = readSupabaseEnvironment({
      SUPABASE_URL: url,
      SUPABASE_PROJECT_REF: projectRef,
      SUPABASE_ANON_KEY: validKey,
    });
    assert.equal(result.configured, false);
    assert.ok(
      result.issues.every((issue) => issue.variable === "SUPABASE_URL"),
    );
  }
});

test("only publishable keys and legacy anon tokens are accepted", () => {
  const syntheticSecret = ["sb", "secret", "abcdefghijklmnopqrstuvwxyz"].join(
    "_",
  );
  const syntheticJwt = [
    "eyJhbGciOiJIUzI1NiJ9",
    "eyJyb2xlIjoic2VydmljZV9yb2xlIn0",
    "signature_placeholder",
  ].join(".");
  const jwtWithClaims = (claims) =>
    [
      "eyJhbGciOiJIUzI1NiJ9",
      Buffer.from(JSON.stringify(claims)).toString("base64url"),
      "signature_placeholder",
    ].join(".");
  const environment = {
    SUPABASE_URL: validUrl,
    SUPABASE_PROJECT_REF: projectRef,
  };
  for (const key of [
    syntheticSecret,
    syntheticJwt,
    jwtWithClaims({}),
    jwtWithClaims({ role: "authenticated" }),
    "unrecognized-opaque-test-value",
  ]) {
    const result = readSupabaseEnvironment({
      ...environment,
      SUPABASE_ANON_KEY: key,
    });
    assert.equal(result.configured, false);
    assert.equal(result.issues[0].variable, "SUPABASE_ANON_KEY");
  }
  assert.equal(
    readSupabaseEnvironment({
      ...environment,
      SUPABASE_ANON_KEY: jwtWithClaims({ role: "anon" }),
    }).configured,
    true,
  );
});

test("requiring configuration throws without echoing secrets", () => {
  const secret = ["sb", "secret", "do", "not", "leak"].join("_");
  try {
    requireSupabaseEnvironment({
      SUPABASE_URL: validUrl,
      SUPABASE_PROJECT_REF: projectRef,
      SUPABASE_ANON_KEY: secret,
    });
    assert.fail("expected a configuration error");
  } catch (error) {
    assert.ok(error instanceof SupabaseConfigurationError);
    assert.deepEqual(error.variables, ["SUPABASE_ANON_KEY"]);
    assert.match(error.message, /SUPABASE_ANON_KEY/);
    assert.ok(!error.message.includes(secret));
    assert.ok(!error.message.includes(validUrl));
  }
});

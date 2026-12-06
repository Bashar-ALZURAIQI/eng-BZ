import assert from "node:assert/strict";
import { test } from "node:test";
import {
  readSupabaseEnvironment,
  requireSupabaseEnvironment,
  SupabaseConfigurationError,
} from "../src/lib/supabase/environment.ts";

const validUrl = "https://eng-bz-platform.supabase.co";
const validKey = "sb_publishable_abcdefghijklmnopqrstuvwxyz012345";

test("missing variables produce an explicit unconfigured result", () => {
  const result = readSupabaseEnvironment({});
  assert.equal(result.configured, false);
  assert.deepEqual(result.issues.map((issue) => issue.variable).sort(), [
    "SUPABASE_ANON_KEY",
    "SUPABASE_URL",
  ]);
});

test("valid public values are accepted", () => {
  const result = readSupabaseEnvironment({
    SUPABASE_URL: validUrl,
    SUPABASE_ANON_KEY: validKey,
  });
  assert.equal(result.configured, true);
  assert.equal(result.environment.url, validUrl);
  assert.equal(result.environment.anonKey, validKey);
});

test("non-HTTPS URLs are rejected", () => {
  const result = readSupabaseEnvironment({
    SUPABASE_URL: "http://localhost:54321",
    SUPABASE_ANON_KEY: validKey,
  });
  assert.equal(result.configured, false);
  assert.equal(result.issues[0].variable, "SUPABASE_URL");
});

test("secret and service-role keys are refused", () => {
  const syntheticSecret = ["sb", "secret", "abcdefghijklmnopqrstuvwxyz"].join(
    "_",
  );
  const syntheticJwt = [
    "eyJhbGciOiJIUzI1NiJ9",
    "eyJyb2xlIjoic2VydmljZV9yb2xlIn0",
    "signature_placeholder",
  ].join(".");
  for (const key of [syntheticSecret, syntheticJwt]) {
    const result = readSupabaseEnvironment({
      SUPABASE_URL: validUrl,
      SUPABASE_ANON_KEY: key,
    });
    assert.equal(result.configured, false);
    assert.equal(result.issues[0].variable, "SUPABASE_ANON_KEY");
  }
});

test("requiring configuration throws without echoing secrets", () => {
  const secret = ["sb", "secret", "do", "not", "leak"].join("_");
  try {
    requireSupabaseEnvironment({
      SUPABASE_URL: validUrl,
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

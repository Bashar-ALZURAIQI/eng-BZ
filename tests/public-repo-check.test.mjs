import assert from "node:assert/strict";
import { test } from "node:test";
import { inspectBlob } from "../scripts/public-repo-check.mjs";

const inspect = (path, value) => inspectBlob(path, Buffer.from(value));

test("the reviewed migration path does not allow other content", () => {
  assert.equal(
    inspect(
      "supabase/migrations/20261212002430_cv_private_exports.sql",
      "select 1;",
    ),
    "sensitive path",
  );
});

test("permits a placeholder environment template and project noreply identity", () => {
  assert.equal(
    inspect(".env.example", "NEXT_PUBLIC_SITE_URL=https://example.invalid"),
    null,
  );
  assert.equal(
    inspect("README.md", "245630842+Bashar-ALZURAIQI@users.noreply.github.com"),
    null,
  );
});

test("blocks sensitive paths, credentials, private contacts, and binary files", () => {
  assert.equal(inspect(".env.local", "value"), "sensitive path");
  assert.equal(inspect("assets/example.pdf", "value"), "sensitive path");
  assert.equal(
    inspect("README.md", "ghp_" + "x".repeat(30)),
    "provider credential",
  );
  assert.equal(
    inspect("README.md", "private" + "@test.invalid"),
    "unapproved email address",
  );
  assert.equal(inspect("README.md", "+90 " + "555 555 5555"), "phone number");
  assert.equal(
    inspectBlob("asset", Buffer.from([0, 255])),
    "binary or non-UTF-8 file",
  );
  assert.equal(
    inspectBlob("module", Buffer.alloc(0), "160000"),
    "unsupported Git object mode",
  );
});

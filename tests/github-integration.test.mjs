import assert from "node:assert/strict";
import test from "node:test";
import {
  githubAdapter,
  githubOwner,
  parseGitHubRepository,
} from "../src/lib/integrations/github.ts";

test("repository import accepts only the approved HTTPS repository or a bare name", () => {
  assert.equal(parseGitHubRepository(" Example.Repo "), "example.repo");
  assert.equal(
    parseGitHubRepository(`https://github.com/${githubOwner}/Example.Repo/`),
    "example.repo",
  );
  for (const input of [
    "..",
    "/first",
    `http://github.com/${githubOwner}/sample`,
    `https://github.com/${githubOwner}/sample/tree/main`,
    `https://github.com/${githubOwner}/sample?query=1`,
    `https://github.com/${githubOwner}/%73ample`,
    "https://github.com/unrelated/sample",
    `https://github.com@example.invalid/${githubOwner}/sample`,
  ])
    assert.equal(parseGitHubRepository(input), null);
});

const repo = {
  id: 42,
  name: "sample",
  owner: { login: githubOwner, type: "User" },
  private: false,
  visibility: "public",
  description: "Synthetic repository",
  language: "TypeScript",
  topics: ["engineering"],
  default_branch: "main",
  archived: false,
  disabled: false,
  fork: false,
  updated_at: "2026-12-12T00:00:00Z",
  pushed_at: null,
};

test("GitHub adapter fetches only fixed public endpoints and keeps README as evidence", async () => {
  const seen = [];
  const evidence = "https://example.invalid/unsolicited-source";
  const adapter = githubAdapter(async (url, init) => {
    seen.push(url);
    assert.equal(init.redirect, "error");
    assert.equal(init.headers.has("authorization"), false);
    if (url.endsWith("/readme"))
      return Response.json({
        content: Buffer.from(evidence).toString("base64"),
        encoding: "base64",
        size: Buffer.byteLength(evidence),
      });
    if (url.endsWith("?per_page=8")) return Response.json([]);
    return Response.json(repo, { headers: { ETag: '"test-etag"' } });
  });
  const result = await adapter.inspect("sample");
  assert.equal(result.etag, '"test-etag"');
  assert.equal(result.evidence.url, `https://github.com/${githubOwner}/sample`);
  assert.equal(result.evidence.readme, evidence);
  assert.deepEqual(seen, [
    `https://api.github.com/repos/${githubOwner}/sample`,
    `https://api.github.com/repos/${githubOwner}/sample/readme`,
    `https://api.github.com/repos/${githubOwner}/sample/releases?per_page=8`,
  ]);
});

test("GitHub adapter rejects invalid names, foreign/private/renamed records and redirects", async () => {
  const origin = githubAdapter(() =>
    assert.fail("must not fetch invalid name"),
  );
  await assert.rejects(origin.inspect("../other"), { reason: "invalid" });
  for (const candidate of [
    { ...repo, private: true },
    { ...repo, name: "renamed" },
    { ...repo, owner: { login: "unrelated", type: "User" } },
  ]) {
    let requests = 0;
    const adapter = githubAdapter(async () => {
      requests += 1;
      return Response.json(candidate);
    });
    await assert.rejects(adapter.inspect("sample"), { reason: "ineligible" });
    assert.equal(requests, 1);
  }
  const redirect = githubAdapter(async () =>
    Response.redirect("https://example.invalid", 301),
  );
  await assert.rejects(redirect.inspect("sample"), { reason: "unavailable" });
});

test("GitHub adapter refreshes independent evidence despite stable repository metadata", async () => {
  let tag = "v1";
  const adapter = githubAdapter(async (url, init) => {
    assert.equal(init.headers.has("if-none-match"), false);
    if (url.endsWith("/readme"))
      return Response.json({
        encoding: "base64",
        size: Buffer.byteLength(tag),
        content: Buffer.from(tag).toString("base64"),
      });
    if (url.endsWith("?per_page=8"))
      return Response.json([
        {
          id: 1,
          tag_name: tag,
          name: null,
          prerelease: false,
          draft: false,
          published_at: null,
        },
      ]);
    return Response.json(repo, { headers: { ETag: '"stable"' } });
  });
  const before = await adapter.inspect("sample");
  tag = "v2";
  const after = await adapter.inspect("sample");
  assert.equal(before.etag, after.etag);
  assert.equal(after.evidence.readme, "v2");
  assert.equal(after.evidence.releases[0].tag, "v2");
});

test("GitHub adapter handles rate limits and response budgets", async () => {
  const limited = githubAdapter(
    async () =>
      new Response(null, { status: 429, headers: { "retry-after": "30" } }),
  );
  await assert.rejects(limited.inspect("sample"), {
    reason: "rate_limited",
    retryAfter: 30,
  });
  const large = githubAdapter(async () => Response.json("x".repeat(400_000)));
  await assert.rejects(large.inspect("sample"), { reason: "unavailable" });
});

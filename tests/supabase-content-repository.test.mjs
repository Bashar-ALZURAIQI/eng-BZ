import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePublishedSeo } from "../src/lib/seo/repository.ts";
import { defaultSeoConfig } from "../src/lib/seo/seo.ts";
import {
  ContentProviderError,
  createSupabasePublicReader,
  groupCompleteLocaleRows,
  readContentProvider,
} from "../src/lib/supabase/content-adapter.ts";

test("content provider selection is explicit and rejects unknown providers", () => {
  assert.equal(readContentProvider({}), "local");
  assert.equal(
    readContentProvider({ ENG_BZ_CONTENT_PROVIDER: "local" }),
    "local",
  );
  assert.equal(
    readContentProvider({ ENG_BZ_CONTENT_PROVIDER: "supabase" }),
    "supabase",
  );
  assert.equal(
    readContentProvider({
      NODE_ENV: "production",
      SUPABASE_URL: "https://eng-bz-platform.supabase.co",
    }),
    "local",
  );
  assert.throws(
    () => readContentProvider({ ENG_BZ_CONTENT_PROVIDER: "mock" }),
    (error) =>
      error instanceof ContentProviderError && !error.message.includes("mock"),
  );
});

test("canonical grouping drops items lacking any required manual locale", () => {
  const grouped = groupCompleteLocaleRows([
    { id: "item-1", locale: "en", title: "EN" },
    { id: "item-1", locale: "ar", title: "AR" },
    { id: "item-1", locale: "tr", title: "TR" },
    { id: "item-2", locale: "en", title: "Incomplete" },
    { id: "item-2", locale: "ar", title: "ناقص" },
  ]);
  assert.equal(grouped.length, 1);
  assert.equal(grouped[0].id, "item-1");
  assert.equal(grouped[0].translations.tr.title, "TR");
});

test("Supabase public reader throws loudly on query errors without fallback", async () => {
  const failingClient = {
    from() {
      return {
        select() {
          return {
            order: async () => ({
              data: null,
              error: { message: "permission denied for view" },
            }),
          };
        },
      };
    },
  };
  const reader = createSupabasePublicReader(failingClient);
  await assert.rejects(
    () => reader.listPublishedProjects(),
    /Failed to load public_projects: permission denied/,
  );
});

test("published SEO remote rows are validated before use", () => {
  const parsed = parsePublishedSeo({
    revision_id: "00000000-0000-4000-8000-000000000101",
    schema_version: 1,
    config: structuredClone(defaultSeoConfig),
    published_at: "2026-12-06T00:00:00.000Z",
  });
  assert.equal(parsed.config.indexingPolicy.allowIndexing, false);

  assert.throws(
    () =>
      parsePublishedSeo({
        revision_id: "00000000-0000-4000-8000-000000000101",
        schema_version: 2,
        config: structuredClone(defaultSeoConfig),
        published_at: "2026-12-06T00:00:00.000Z",
      }),
    /unsupported schema version/i,
  );
});

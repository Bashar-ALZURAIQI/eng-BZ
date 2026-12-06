import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertSeoPublishable,
  buildPublicSitemapEntries,
  defaultSeoConfig,
  filterIndexableRecords,
  isIndexingEnabled,
  resolveSiteOrigin,
  seoSchemaVersion,
  validateSeoConfig,
} from "../src/lib/seo/seo.ts";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildPersonJsonLd,
  buildProfilePageJsonLd,
  buildWebsiteJsonLd,
  serializeJsonLd,
} from "../src/lib/seo/structured-data.ts";

const cloneSeo = () => structuredClone(defaultSeoConfig);

test("the default Phase 04 SEO configuration is valid and non-indexable", () => {
  assert.equal(seoSchemaVersion, 1);
  assert.equal(defaultSeoConfig.indexingPolicy.allowIndexing, false);
  assert.equal(defaultSeoConfig.indexingPolicy.verifiedDomain, null);
  assert.equal(validateSeoConfig(defaultSeoConfig).success, true);
  assert.equal(
    isIndexingEnabled(defaultSeoConfig, {
      NODE_ENV: "production",
      ENG_BZ_ALLOW_INDEXING: "true",
    }),
    false,
    "unverified domain and allowIndexing=false prevent indexing even in production",
  );
});

test("SEO validation rejects non-production indexing, unverified domains and misleading titles", () => {
  const devIndexing = cloneSeo();
  devIndexing.indexingPolicy.allowIndexing = true;
  devIndexing.indexingPolicy.environment = "staging";
  devIndexing.indexingPolicy.verifiedDomain = "eng.example.com";
  assert.equal(validateSeoConfig(devIndexing).success, false);

  const unverifiedDomain = cloneSeo();
  unverifiedDomain.indexingPolicy.allowIndexing = true;
  unverifiedDomain.indexingPolicy.environment = "production";
  unverifiedDomain.indexingPolicy.verifiedDomain = "example.invalid";
  assert.equal(validateSeoConfig(unverifiedDomain).success, false);

  const misleadingRole = cloneSeo();
  misleadingRole.identity.roleLabel.en = "Graduated Computer Engineer";
  assert.equal(validateSeoConfig(misleadingRole).success, false);

  const openRedirect = cloneSeo();
  openRedirect.redirects.push({
    sourcePath: "/en/old",
    targetPath: "/admin/secret",
    statusCode: 301,
    active: true,
  });
  assert.equal(validateSeoConfig(openRedirect).success, false);
});

test("private, restricted, draft and incomplete items never enter SEO projections", () => {
  const filtered = filterIndexableRecords([
    {
      status: "published",
      visibility: "public_view_only",
      localesComplete: true,
    },
    {
      status: "published",
      visibility: "public_download",
      localesComplete: true,
    },
    { status: "published", visibility: "private", localesComplete: true },
    { status: "published", visibility: "restricted", localesComplete: true },
    { status: "draft", visibility: "public_view_only", localesComplete: true },
    {
      status: "published",
      visibility: "public_view_only",
      localesComplete: false,
    },
  ]);
  assert.equal(filtered.length, 2);

  assert.equal(
    buildPublicSitemapEntries("https://eng.example.com", [
      {
        slug: "public-proj",
        status: "published",
        visibility: "public_view_only",
      },
    ]).length,
    0,
    "non-indexable Phase 04 baseline returns empty sitemap",
  );

  const entries = buildPublicSitemapEntries(
    "https://eng.example.com",
    [
      {
        slug: "public-proj",
        status: "published",
        visibility: "public_view_only",
      },
      { slug: "secret-proj", status: "published", visibility: "private" },
      { slug: "draft-proj", status: "draft", visibility: "public_view_only" },
    ],
    defaultSeoConfig,
    { includeWhenNoindex: true },
  );
  assert.ok(
    entries.some(
      (e) => e.url === "https://eng.example.com/en/projects/public-proj",
    ),
  );
  assert.ok(!entries.some((e) => e.url.includes("secret-proj")));
  assert.ok(!entries.some((e) => e.url.includes("draft-proj")));
  assert.ok(
    entries.every(
      (e) =>
        e.alternates["x-default"] &&
        e.alternates.en &&
        e.alternates.ar &&
        e.alternates.tr,
    ),
    "every sitemap entry has reciprocal en/ar/tr/x-default alternates",
  );
});

test("structured data builds accurate student identity and escapes HTML script breakouts", () => {
  const person = buildPersonJsonLd(
    "https://eng.example.com",
    "ar",
    defaultSeoConfig,
  );
  assert.equal(person["@type"], "Person");
  assert.equal(person.name, "بشار الزريقي");
  assert.equal(person.jobTitle, "طالب هندسة حاسوب");
  assert.equal(person.affiliation.name, "جامعة أتاتورك");
  assert.ok(person.sameAs.includes("https://github.com/Bashar-ALZURAIQI"));

  const website = buildWebsiteJsonLd(
    "https://eng.example.com",
    "en",
    defaultSeoConfig,
  );
  assert.equal(website["@type"], "WebSite");

  const profilePage = buildProfilePageJsonLd(
    "https://eng.example.com",
    "tr",
    defaultSeoConfig,
  );
  assert.equal(profilePage["@type"], "ProfilePage");

  const breadcrumbs = buildBreadcrumbJsonLd("https://eng.example.com", [
    { name: "Home", path: "/en" },
    { name: "Projects", path: "/en/projects" },
  ]);
  assert.equal(breadcrumbs.itemListElement.length, 2);

  assert.throws(
    () =>
      buildArticleJsonLd("https://eng.example.com", "en", {
        title: "Secret",
        summary: "Private",
        path: "/en/research/secret",
        status: "published",
        visibility: "private",
      }),
    /Non-public or unpublished/,
  );

  const escaped = serializeJsonLd({
    note: "</script><script>alert(1)</script>",
  });
  assert.ok(!escaped.includes("</script>"));
  assert.ok(escaped.includes("\\u003c/script\\u003e"));
});

test("SEO publishing gate enforces draft status and valid config", () => {
  assert.doesNotThrow(() =>
    assertSeoPublishable(
      {
        id: "10000000-0000-4000-8000-000000000010",
        revision: 1,
        status: "draft",
        schemaVersion: 1,
        config: cloneSeo(),
      },
      null,
    ),
  );
  assert.throws(
    () =>
      assertSeoPublishable(
        {
          id: "10000000-0000-4000-8000-000000000010",
          revision: 1,
          status: "published",
          schemaVersion: 1,
          config: cloneSeo(),
        },
        null,
      ),
    /only a draft/i,
  );
  assert.equal(
    resolveSiteOrigin({ NEXT_PUBLIC_SITE_URL: "javascript:alert(1)" }),
    "http://localhost:3000",
  );
});

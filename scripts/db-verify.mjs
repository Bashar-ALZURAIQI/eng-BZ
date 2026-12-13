/**
 * Local PostgreSQL verification for the Phase 04 schema.
 *
 * Runs every ordered migration against PGlite (WASM PostgreSQL), then proves
 * the lifecycle, publication, appearance, SEO, portrait, share-link, and RLS
 * contracts with positive and negative tests. Never connects to remote Supabase.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import baseline from "../src/lib/design/default-appearance.json" with { type: "json" };
import seoBaseline from "../src/lib/seo/default-seo.json" with { type: "json" };
import { bootstrapSql, createVerificationDatabase } from "./db-bootstrap.mjs";

const migrationsUrl = new URL("../supabase/migrations/", import.meta.url);
const migrations = readdirSync(migrationsUrl)
  .filter((name) => name.endsWith(".sql"))
  .sort();

const db = createVerificationDatabase();

const ids = {
  account: "10000000-0000-4000-8000-000000000001",
  inactiveAccount: "10000000-0000-4000-8000-000000000002",
  authUser: "20000000-0000-4000-8000-000000000001",
  authSession: "20000000-0000-4000-8000-000000000003",
  unrelatedAuthUser: "99999999-0000-4000-8000-000000000099",
  project: "30000000-0000-4000-8000-000000000001",
  education: "30000000-0000-4000-8000-000000000002",
  profile: "30000000-0000-4000-8000-000000000003",
  draftItem: "30000000-0000-4000-8000-000000000004",
  articleItem: "30000000-0000-4000-8000-000000000005",
  publicMedia: "40000000-0000-4000-8000-000000000001",
  privateMedia: "40000000-0000-4000-8000-000000000002",
  portraitOriginal: "40000000-0000-4000-8000-000000000003",
  portraitDerivative: "40000000-0000-4000-8000-000000000004",
  restrictedMedia: "40000000-0000-4000-8000-000000000005",
  technology: "50000000-0000-4000-8000-000000000001",
  publicOrg: "60000000-0000-4000-8000-000000000001",
  privateOrg: "60000000-0000-4000-8000-000000000002",
  restrictedDoc: "70000000-0000-4000-8000-000000000001",
  preset: "00000000-0000-4000-8000-000000000001",
  baselineRevision: "00000000-0000-4000-8000-000000000002",
  seoBaselineRevision: "00000000-0000-4000-8000-000000000101",
};

async function applyMigrations() {
  await db.exec(bootstrapSql);
  for (const name of migrations) {
    const sql = readFileSync(new URL(name, migrationsUrl), "utf8");
    try {
      await db.exec(sql);
    } catch (error) {
      throw new Error(`Migration ${name} failed: ${error.message}`);
    }
  }
  console.log(`Applied ${migrations.length} migrations.`);
}

async function asActor(
  role,
  sub = "",
  aal = "aal2",
  session = ids.authSession,
) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
    sub,
  ]);
  await db.query("select set_config('request.jwt.claims', $1, false)", [
    JSON.stringify({ role, sub, aal, session_id: session }),
  ]);
  await asStorageOperation("");
  await db.exec(`set role ${role}`);
}

async function asStorageOperation(operation) {
  await db.query(
    "select set_config('eng_bz_test.storage_operation', $1, false)",
    [operation],
  );
}

async function asPostgres() {
  await db.exec("reset role");
  await db.query(
    "select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)",
  );
}

async function expectError(work, pattern, label) {
  try {
    await work();
  } catch (error) {
    assert.match(String(error.message), pattern, label);
    return;
  }
  assert.fail(`Expected an error for: ${label}`);
}

async function count(sql, parameters = []) {
  const result = await db.query(sql, parameters);
  return Number(Object.values(result.rows[0])[0]);
}

async function addTranslation(itemId, locale, revision, title) {
  const inserted = await db.query(
    `insert into app.content_translation
      (content_item_id, locale, revision, title, summary, body, complete)
     values ($1, $2, $3, $4, $4, '{"blocks":[]}'::jsonb, true)
     returning id, revision`,
    [itemId, locale, revision, title],
  );
  const translation = inserted.rows[0];
  await db.query(
    `insert into app.translation_review
      (content_translation_id, revision, decision, reviewer_account_id)
     values ($1, $2, 'approved', $3)`,
    [translation.id, translation.revision, ids.account],
  );
}

async function seedContent() {
  await asPostgres();
  await db.exec(`
    insert into auth.users (id) values ('${ids.authUser}');
    insert into auth.sessions (id, user_id, aal)
    values ('${ids.authSession}', '${ids.authUser}', 'aal2');
    insert into app.owner_account (id, auth_user_id, display_name, is_active)
    values
      ('${ids.account}', '${ids.authUser}', 'Repository Owner', true),
      ('${ids.inactiveAccount}', '20000000-0000-4000-8000-000000000002', 'Suspended Account', false);

    insert into app.technology (id, slug, name, category)
    values ('${ids.technology}', 'typescript', 'TypeScript', 'language');

    insert into app.organization (id, slug, name, kind, visibility, approved, verification)
    values
      ('${ids.publicOrg}', 'ataturk-university', 'Atatürk University', 'university', 'public_view_only', true, 'verified'),
      ('${ids.privateOrg}', 'internal-group', 'Internal Group', 'organization', 'private', false, 'unverified');

    insert into app.media_asset
      (id, kind, status, bucket, object_path, mime_type, byte_size,
       checksum_sha256, width, height, visibility, is_original, approved_at, approved_by)
    values
      ('${ids.publicMedia}', 'image', 'approved', 'eng-bz-public-media',
       'public/project.webp', 'image/webp', 2048,
       repeat('a', 64), 1200, 800, 'public_view_only', false, now(), '${ids.account}'),
      ('${ids.privateMedia}', 'document', 'approved', 'eng-bz-originals',
       'private/record.pdf', 'application/pdf', 4096,
       repeat('b', 64), null, null, 'private', true, now(), '${ids.account}'),
      ('${ids.portraitOriginal}', 'portrait', 'approved', 'eng-bz-portraits',
       'private/portrait-original.png', 'image/png', 8192,
       repeat('c', 64), 2000, 2000, 'private', true, now(), '${ids.account}'),
      ('${ids.portraitDerivative}', 'portrait', 'approved', 'eng-bz-public-media',
       'public/portrait-derivative.webp', 'image/webp', 4096,
       repeat('d', 64), 800, 800, 'public_view_only', false, now(), '${ids.account}'),
      ('${ids.restrictedMedia}', 'document', 'approved', 'eng-bz-shared-documents',
       'shared/transcript.pdf', 'application/pdf', 5120,
       repeat('e', 64), null, null, 'restricted', true, now(), '${ids.account}');

    insert into app.media_translation (media_asset_id, locale, alt_text)
    values ('${ids.publicMedia}', 'en', 'Project dashboard');

    insert into app.document (id, media_asset_id, kind, title, visibility, download_allowed)
    values ('${ids.restrictedDoc}', '${ids.restrictedMedia}', 'transcript', 'Restricted Academic Record', 'restricted', false);

    insert into app.content_item (id, kind, slug, status, visibility, sort_order)
    values
      ('${ids.profile}', 'profile', 'profile', 'draft', 'public_view_only', 0),
      ('${ids.project}', 'project', 'eng-bz-platform', 'draft',
       'public_view_only', 1),
      ('${ids.education}', 'education', 'computer-engineering', 'draft',
       'public_view_only', 2),
      ('${ids.draftItem}', 'project', 'unpublished-experiment', 'draft',
       'private', 3),
      ('${ids.articleItem}', 'article', 'isolated-postgres-architecture', 'draft',
       'public_view_only', 4);

    insert into app.profile (content_item_id, email, portrait_media_id)
    values ('${ids.profile}', 'owner@example.com', '${ids.publicMedia}');

    insert into app.professional_link
      (profile_item_id, label, url, kind, visibility, approved)
    values ('${ids.profile}', 'GitHub', 'https://github.com/example',
      'github', 'public_view_only', true);

    insert into app.project
      (content_item_id, category, repository_url, started_year, verification)
    values ('${ids.project}', 'web_platform',
      'https://github.com/example/eng-bz', 2025, 'verified');

    insert into app.project_technology (project_id, technology_id)
    values ('${ids.project}', '${ids.technology}');

    insert into app.project_metric
      (project_id, label, value, unit, verified, source_url)
    values ('${ids.project}', 'Public routes', 21, 'routes', true,
      'https://github.com/example/eng-bz');

    insert into app.education
      (content_item_id, institution, organization_id, start_date, verification)
    values ('${ids.education}', 'Atatürk University', '${ids.publicOrg}', '2021-09-01', 'verified');

    insert into app.article
      (content_item_id, topic, reading_minutes, published_at, verification)
    values ('${ids.articleItem}', 'PostgreSQL Security', 6, '2026-12-06', 'verified');

    insert into app.content_media
      (content_item_id, media_asset_id, role, sort_order)
    values ('${ids.project}', '${ids.publicMedia}', 'cover', 0);

    insert into app.seo_redirect (source_path, target_path, status_code, active, content_item_id)
    values
      ('/en/legacy-project', '/en/projects/eng-bz-platform', 301, true, '${ids.project}'),
      ('/en/secret-old-path', '/en/projects/unpublished-experiment', 301, true, '${ids.draftItem}');
  `);

  await asActor("authenticated", ids.authUser);
  for (const [itemId, slug] of [
    [ids.profile, "profile"],
    [ids.project, "eng-bz-platform"],
    [ids.education, "computer-engineering"],
    [ids.draftItem, "unpublished-experiment"],
    [ids.articleItem, "isolated-postgres-architecture"],
  ]) {
    for (const locale of ["en", "ar", "tr"]) {
      await addTranslation(itemId, locale, 1, `${slug}-${locale}`);
    }
  }

  await db.query("select app.publish_content_item($1, 1)", [ids.project]);
  await db.query("select app.publish_content_item($1, 1)", [ids.education]);
  await db.query("select app.publish_content_item($1, 1)", [ids.profile]);
  await db.query("select app.publish_content_item($1, 1)", [ids.articleItem]);
  console.log("Seeded canonical content and published four items.");
}

async function testContentPublication() {
  await asActor("anon");

  const visible = await db.query(
    "select item_id, locale, title from public.public_content order by item_id, locale",
  );
  assert.equal(visible.rows.length, 12, "four public items x three locales");
  assert.equal(
    new Set(visible.rows.map((row) => row.item_id)).size,
    4,
    "draft item stays invisible",
  );

  assert.equal(
    await count("select count(*) from app.content_item"),
    4,
    "RLS hides draft rows from anonymous readers",
  );
  assert.equal(
    await count("select count(*) from public.public_projects"),
    3,
    "project view exposes only the published project in each locale",
  );
  assert.equal(
    await count("select count(*) from public.public_education"),
    3,
    "education view respects locale rows",
  );
  assert.equal(
    await count("select count(*) from public.public_profile"),
    3,
    "profile view exposes one row per locale",
  );
  assert.equal(
    await count("select count(*) from public.public_articles"),
    3,
    "article view exposes published articles across all three locales",
  );
  assert.equal(
    await count("select count(*) from public.public_organizations"),
    1,
    "only approved public organizations are exposed",
  );

  await expectError(
    () =>
      db.exec(
        "insert into app.content_item (kind, slug) values ('project', 'intruder')",
      ),
    /permission denied/i,
    "anonymous writes fail at the grant layer",
  );

  await expectError(
    () => db.query("select app.publish_content_item($1, 1)", [ids.draftItem]),
    /permission denied/i,
    "anonymous visitors cannot publish",
  );

  await asActor("authenticated", ids.authUser);
  await expectError(
    () =>
      db.exec(
        `update app.content_translation set title = 'changed'
         where content_item_id = '${ids.project}' and locale = 'en'`,
      ),
    /immutable/i,
    "published translations are immutable in place",
  );
  await expectError(
    () =>
      db.query(
        "update app.content_translation set revision = 2 where content_item_id = $1 and locale = 'en'",
        [ids.project],
      ),
    /immutable/i,
    "a revision-only move cannot remove one published language",
  );
  await expectError(
    () =>
      db.query(
        "delete from app.content_translation where content_item_id = $1 and locale = 'tr'",
        [ids.project],
      ),
    /immutable/i,
    "a published language cannot be deleted on its own",
  );
  await expectError(
    () =>
      db.query(
        `delete from app.translation_review
         where content_translation_id in (
           select id from app.content_translation where content_item_id = $1
         )`,
        [ids.project],
      ),
    /published review.*immutable/i,
    "editing live approvals requires a new revision",
  );

  await expectError(
    () =>
      db.exec(
        `insert into app.content_item (kind, slug, status)
         values ('project', 'bypass-publish', 'published')`,
      ),
    /publish content item .* through app\.publish_content_item/i,
    "direct insert with status='published' is blocked by trigger",
  );

  await expectError(
    () =>
      db.exec(
        `update app.content_item set status = 'draft' where id = '${ids.project}'`,
      ),
    /unpublish content item .* through app\.unpublish_content_item/i,
    "direct unpublish bypassing app.unpublish_content_item is blocked",
  );

  await expectError(
    () =>
      db.exec(
        `insert into app.content_translation
          (content_item_id, locale, revision, origin, title, complete)
         values ('${ids.draftItem}', 'en', 3, 'ai_translated', 'ai title', true)`,
      ),
    /check constraint/i,
    "non-manual translation origin is blocked by constraint",
  );

  await expectError(
    () =>
      db.exec(
        `insert into app.content_translation
          (content_item_id, locale, revision, title, complete)
         values ('${ids.draftItem}', 'en', 4, '   ', true)`,
      ),
    /check constraint/i,
    "marking a blank translation complete is blocked",
  );

  const draftOnly = await db.query(
    `insert into app.content_translation
      (content_item_id, locale, revision, title, complete)
     values ($1, 'en', 2, 'revision-two', true)
     returning id`,
    [ids.draftItem],
  );
  await expectError(
    () =>
      db.query(
        `insert into app.translation_review
          (content_translation_id, revision, decision, reviewer_account_id)
         values ($1, 2, 'approved', $2)`,
        [draftOnly.rows[0].id, ids.inactiveAccount],
      ),
    /not an active owner account/i,
    "inactive owner accounts cannot approve translations",
  );

  await db.query(
    `insert into app.translation_review
      (content_translation_id, revision, decision, reviewer_account_id)
     values ($1, 2, 'approved', $2)`,
    [draftOnly.rows[0].id, ids.account],
  );
  await expectError(
    () => db.query("select app.publish_content_item($1, 2)", [ids.draftItem]),
    /incomplete or unreviewed for: ar, tr/i,
    "publication requires complete reviewed translations for every locale",
  );

  await expectError(
    () =>
      db.query(
        `insert into app.translation_review
          (content_translation_id, revision, decision, reviewer_account_id)
         values ($1, 9, 'approved', $2)`,
        [draftOnly.rows[0].id, ids.account],
      ),
    /does not match translation/i,
    "reviews are pinned to the exact translation revision",
  );

  // Verify unpublishing removes item from public projections & sitemap
  await db.query("select app.unpublish_content_item($1)", [ids.education]);
  await expectError(
    () =>
      db.query(
        "update app.content_translation set title = 'revised' where content_item_id = $1",
        [ids.education],
      ),
    /immutable/i,
    "withdrawal preserves the historical revision and reviews",
  );
  await asActor("anon");
  assert.equal(
    await count("select count(*) from public.public_education"),
    0,
    "unpublished education item disappears immediately from public views",
  );
  assert.equal(
    await count(
      "select count(*) from public.public_sitemap_entries where item_id = $1",
      [ids.education],
    ),
    0,
    "unpublished item is excluded from sitemap projection",
  );

  await asPostgres();
  console.log(
    "Content lifecycle, bypass guards and publication gate verified.",
  );
}

async function testAppearancePublication() {
  await asActor("anon");
  let live = await db.query(
    "select revision_id, config from public.public_appearance",
  );
  assert.equal(live.rows.length, 1, "exactly one live appearance revision");
  assert.deepEqual(
    live.rows[0].config,
    baseline,
    "seeded live appearance matches the typed baseline JSON",
  );

  const draftVisibleToAnon = async (draftId) =>
    count("select count(*) from app.appearance_revision where id = $1", [
      draftId,
    ]);

  await asActor("authenticated", ids.authUser);
  const created = await db.query(
    "select app.create_appearance_draft($1) as id",
    [ids.preset],
  );
  const draftId = created.rows[0].id;

  const baselineStatus = await db.query(
    "select status from app.appearance_revision where id = $1",
    [ids.baselineRevision],
  );
  assert.equal(
    baselineStatus.rows[0].status,
    "published",
    "baseline remains published until a new revision goes live",
  );

  await asActor("anon");
  assert.equal(
    await draftVisibleToAnon(draftId),
    0,
    "drafts never reach anonymous readers",
  );

  await asActor("authenticated", ids.authUser);
  await db.query(
    `update app.appearance_revision
     set config = jsonb_set(config, '{layout,density}', '"compact"')
     where id = $1`,
    [draftId],
  );
  await db.query("select app.publish_appearance_revision($1)", [draftId]);
  const changedLive = await db.query(
    "update app.appearance_revision set config = config where id = $1 returning id",
    [draftId],
  );
  assert.equal(changedLive.rows.length, 0, "live appearance cannot be edited");

  await asActor("anon");
  live = await db.query(
    "select revision_id, config from public.public_appearance",
  );
  assert.equal(
    live.rows.length,
    1,
    "publication moves the single live pointer",
  );
  assert.equal(live.rows[0].revision_id, draftId);
  assert.equal(live.rows[0].config.layout.density, "compact");

  await asActor("authenticated", ids.authUser);
  await db.query("select app.restore_default_appearance()");

  await asActor("anon");
  live = await db.query(
    "select revision_id, config from public.public_appearance",
  );
  assert.notEqual(live.rows[0].revision_id, draftId);
  assert.deepEqual(
    live.rows[0].config,
    baseline,
    "restoring the default reapplies the accepted Phase 03.3 baseline",
  );

  await asActor("authenticated", ids.authUser);
  const rolledBack = await db.query(
    "select app.rollback_appearance_revision($1) as id",
    [draftId],
  );
  await asActor("anon");
  live = await db.query(
    "select revision_id, config from public.public_appearance",
  );
  assert.equal(live.rows[0].revision_id, rolledBack.rows[0].id);
  assert.equal(live.rows[0].config.layout.density, "compact");

  await asActor("authenticated", ids.authUser);
  await db.query("select app.restore_default_appearance()");
  await expectError(
    () => db.query("select app.publish_appearance_revision($1)", [draftId]),
    /only a draft/i,
    "an already published revision cannot be re-published",
  );

  await asPostgres();
  console.log(
    "Appearance drafting, publishing, rollback and restore verified.",
  );
}

async function testSeoAndSiteSettings() {
  await asActor("anon");
  const liveSeo = await db.query(
    "select revision_id, config from public.public_seo",
  );
  assert.equal(liveSeo.rows.length, 1, "exactly one live SEO revision");
  assert.deepEqual(
    liveSeo.rows[0].config,
    seoBaseline,
    "seeded live SEO matches default-seo.json",
  );

  // Public vs private site settings
  const publicSettings = await db.query(
    "select key, value from public.public_site_settings order by key",
  );
  assert.equal(publicSettings.rows.length, 3);
  assert.equal(
    await count(
      "select count(*) from app.site_setting where key = 'admin_maintenance_mode'",
    ),
    0,
    "private site settings stay invisible to anon",
  );

  // Sitemap & redirect projections exclude private/draft items
  const sitemapRows = await db.query(
    "select slug from public.public_sitemap_entries",
  );
  const sitemapSlugs = sitemapRows.rows.map((r) => r.slug);
  assert.ok(sitemapSlugs.includes("eng-bz-platform"));
  assert.ok(sitemapSlugs.includes("isolated-postgres-architecture"));
  assert.ok(
    !sitemapSlugs.includes("unpublished-experiment"),
    "private/draft items never appear in public_sitemap_entries",
  );

  const redirects = await db.query(
    "select source_path from public.public_seo_redirects",
  );
  assert.deepEqual(
    redirects.rows.map((r) => r.source_path),
    ["/en/legacy-project"],
    "redirects pointing to unpublished/private items are hidden",
  );

  // SEO draft isolation & indexing gate
  await asActor("authenticated", ids.authUser);
  const draftSeo = await db.query("select app.create_seo_draft() as id");
  const draftSeoId = draftSeo.rows[0].id;

  await asActor("anon");
  assert.equal(
    await count("select count(*) from app.seo_revision where id = $1", [
      draftSeoId,
    ]),
    0,
    "SEO drafts remain invisible to anon",
  );

  await asActor("authenticated", ids.authUser);
  await expectError(
    () =>
      db.query(
        `update app.seo_revision
         set config = jsonb_set(config, '{indexingPolicy,allowIndexing}', 'true'::jsonb)
         where id = $1`,
        [draftSeoId],
      ),
    /indexing requires production environment and a verified domain/i,
    "SEO indexing cannot be turned on without production + verified domain",
  );

  await db.query("select app.publish_seo_revision($1)", [draftSeoId]);
  const changedLive = await db.query(
    "update app.seo_revision set config = config where id = $1 returning id",
    [draftSeoId],
  );
  assert.equal(changedLive.rows.length, 0, "live SEO cannot be edited");
  await db.query("select app.restore_default_seo()");

  await asActor("anon");
  const restoredSeo = await db.query("select config from public.public_seo");
  assert.deepEqual(restoredSeo.rows[0].config, seoBaseline);

  await asPostgres();
  const deletedItem = await db.query(
    "insert into app.content_item (kind, slug) values ('project', 'deleted-draft') returning id",
  );
  const deletedId = deletedItem.rows[0].id;
  await db.query(
    `insert into app.seo_redirect (source_path, target_path, content_item_id)
     values ('/en/retired-draft', '/en/projects/deleted-draft', $1)`,
    [deletedId],
  );
  await asActor("authenticated", ids.authUser);
  await db.query("delete from app.content_item where id = $1", [deletedId]);
  await asActor("anon");
  assert.equal(
    await count(
      "select count(*) from public.public_seo_redirects where source_path = '/en/retired-draft'",
    ),
    0,
    "deleting a draft cannot turn its redirect into a standalone public redirect",
  );
  await asPostgres();
  console.log(
    "SEO Studio versioning, privacy exclusion and site settings verified.",
  );
}

async function testPortraitAndShareLinks() {
  await asPostgres();
  const draftPortraitId = "80000000-0000-4000-8000-000000000001";
  await db.exec(`
    insert into app.portrait_revision
      (id, revision, status, original_media_asset_id, derivative_media_asset_id,
       alt_text, created_by)
    values
      ('${draftPortraitId}', 1, 'draft', '${ids.portraitOriginal}',
       '${ids.portraitDerivative}',
       '{"en":"Portrait","ar":"صورة","tr":"Portre"}'::jsonb, '${ids.account}');
    insert into storage.objects (bucket_id, name)
    values ('eng-bz-public-media', 'public/portrait-derivative.webp');
  `);

  await asActor("anon");
  assert.equal(
    await count("select count(*) from public.public_portrait"),
    0,
    "draft portrait revision stays invisible to anon",
  );
  const portraitObject =
    "select count(*) from storage.objects where name = 'public/portrait-derivative.webp'";
  await asStorageOperation("object.get_authenticated");
  assert.equal(
    await count(portraitObject),
    0,
    "draft portrait object is private",
  );

  await asPostgres();
  await db.exec(`
    update app.portrait_revision
    set status = 'published', published_at = now()
    where id = '${draftPortraitId}';
  `);

  await asActor("anon");
  const livePortrait = await db.query(
    "select id, media_asset_id from public.public_portrait",
  );
  assert.equal(livePortrait.rows.length, 1);
  assert.equal(livePortrait.rows[0].media_asset_id, ids.portraitDerivative);
  await asStorageOperation("object.get_authenticated");
  assert.equal(
    await count(portraitObject),
    1,
    "published portrait can be read",
  );
  const portraitCols = await db.query(`
    select count(*)::int as leaked
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'public_portrait'
      and column_name = 'original_media_asset_id'
  `);
  assert.equal(
    portraitCols.rows[0].leaked,
    0,
    "public_portrait never exposes original_media_asset_id",
  );

  await asPostgres();
  await db.exec(`
    update app.portrait_revision
    set status = 'withdrawn', withdrawn_at = now()
    where id = '${draftPortraitId}';
  `);
  await asActor("anon");
  assert.equal(
    await count("select count(*) from public.public_portrait"),
    0,
    "withdrawn portrait disappears immediately from public_portrait",
  );
  await asStorageOperation("object.get_authenticated");
  assert.equal(
    await count(portraitObject),
    0,
    "withdrawn portrait denies reads",
  );

  // Restricted share link expiry, revocation & redemption limit
  await asPostgres();
  const validHash = "1".repeat(64);
  const expiredHash = "2".repeat(64);
  const revokedHash = "3".repeat(64);
  const withdrawnAssetHash = "4".repeat(64);
  await db.exec(`
    insert into app.share_link (document_id, token_hash, expires_at, max_redemptions, created_by)
    values
      ('${ids.restrictedDoc}', '${validHash}', now() + interval '1 day', 1, '${ids.account}'),
      ('${ids.restrictedDoc}', '${expiredHash}', now() - interval '1 hour', 5, '${ids.account}');
    insert into app.share_link (document_id, token_hash, expires_at, revoked_at, created_by)
    values
      ('${ids.restrictedDoc}', '${revokedHash}', now() + interval '1 day', now(), '${ids.account}');
    insert into app.share_link (document_id, token_hash, expires_at, created_by)
    values ('${ids.restrictedDoc}', '${withdrawnAssetHash}', now() + interval '1 day', '${ids.account}');
  `);

  await asActor("anon");
  assert.equal(
    await count("select count(*) from public.public_documents"),
    0,
    "restricted documents never appear in public_documents",
  );
  await expectError(
    () => db.query("select * from app.redeem_share_link($1)", [validHash]),
    /permission denied/i,
    "anon cannot call redeem_share_link",
  );

  await asActor("authenticated", ids.unrelatedAuthUser);
  await expectError(
    () => db.query("select * from app.redeem_share_link($1)", [validHash]),
    /permission denied/i,
    "unrelated authenticated user cannot call redeem_share_link",
  );

  await asActor("service_role");
  const redeemed = await db.query(
    "select * from app.redeem_share_link($1, $2, $3)",
    [validHash, "a".repeat(64), "b".repeat(64)],
  );
  assert.equal(redeemed.rows.length, 1);
  assert.equal(redeemed.rows[0].document_id, ids.restrictedDoc);
  assert.equal(redeemed.rows[0].bucket, "eng-bz-shared-documents");

  await expectError(
    () => db.query("select * from app.redeem_share_link($1)", [validHash]),
    /redemption limit reached/i,
    "exhausted share link cannot be redeemed again",
  );
  await expectError(
    () => db.query("select * from app.redeem_share_link($1)", [expiredHash]),
    /expired/i,
    "expired share link is rejected",
  );
  await expectError(
    () => db.query("select * from app.redeem_share_link($1)", [revokedHash]),
    /revoked/i,
    "revoked share link is rejected",
  );
  await asPostgres();
  await db.query(
    "update app.media_asset set status = 'withdrawn' where id = $1",
    [ids.restrictedMedia],
  );
  await asActor("service_role");
  await expectError(
    () =>
      db.query("select * from app.redeem_share_link($1)", [withdrawnAssetHash]),
    /not approved for restricted sharing/i,
    "withdrawn assets cannot issue a new restricted share",
  );
  await asPostgres();
  assert.equal(
    await count(
      "select redemption_count from app.share_link where token_hash = $1",
      [withdrawnAssetHash],
    ),
    0,
    "an unusable asset does not consume the share grant",
  );

  console.log(
    "Portrait isolation, withdrawal and restricted share-link tests passed.",
  );
}

async function testSecurityPosture() {
  await asPostgres();
  const rlsOff = await count(`
    select count(*)
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'app'
      and c.relkind = 'r'
      and not c.relrowsecurity
  `);
  assert.equal(rlsOff, 0, "every table in app schema has RLS enabled");

  const invokerViews = await db.query(`
    select count(*)::int as total,
           count(*) filter (where reloptions @> array['security_invoker=true'])::int
             as invoker
    from pg_class
    where relkind = 'v' and relnamespace = 'public'::regnamespace
  `);
  assert.ok(
    invokerViews.rows[0].total >= 30,
    "all public projection views exist",
  );
  assert.equal(
    invokerViews.rows[0].invoker,
    invokerViews.rows[0].total,
    "every public view executes with the caller's privileges",
  );

  const leakedColumns = await db.query(`
    select count(*)::int as total
    from information_schema.columns
    where table_schema = 'public'
      and column_name in ('object_path', 'bucket', 'token_hash', 'checksum_sha256', 'original_media_asset_id')
      and table_name like 'public_%'
      and table_name <> 'public_media'
  `);
  assert.equal(
    leakedColumns.rows[0].total,
    0,
    "no private paths or originals in public views",
  );

  const buckets = await db.query(
    "select count(*)::int as total, count(*) filter (where public)::int as open from storage.buckets",
  );
  assert.ok(buckets.rows[0].total >= 5, "all storage buckets exist");
  assert.equal(buckets.rows[0].open, 0, "no storage bucket is public");

  assert.equal(
    await count(
      "select count(*) from pg_policies where schemaname = 'app' and not (roles <@ '{anon,authenticated}'::name[])",
    ),
    0,
    "every policy names explicit roles",
  );

  for (const table of [
    "owner_account",
    "translation_review",
    "share_link",
    "share_redemption",
    "audit_event",
    "backup_record",
    "contact_message",
  ]) {
    assert.equal(
      await count("select has_table_privilege('anon', $1, 'SELECT')::int", [
        `app.${table}`,
      ]),
      0,
      `anon has no direct grant on ${table}`,
    );
  }
  for (const table of [
    "content_publication",
    "content_version",
    "appearance_publication",
    "seo_publication",
  ]) {
    for (const operation of ["INSERT", "UPDATE", "DELETE"]) {
      assert.equal(
        await count(
          "select has_table_privilege('authenticated', $1, $2)::int",
          [`app.${table}`, operation],
        ),
        0,
        `${table} ${operation} is reserved for the publication functions`,
      );
    }
  }
  assert.equal(
    await count(
      "select has_function_privilege('anon', 'app.is_owner()', 'EXECUTE')::int",
    ),
    0,
    "anon cannot execute the owner probe",
  );
  assert.equal(
    await count(
      "select has_function_privilege('anon', 'app.publish_content_item(uuid, integer)', 'EXECUTE')::int",
    ),
    0,
    "anon cannot execute publishing functions",
  );
  assert.equal(
    await count(
      "select count(*) from pg_proc where oid in ('public.owner_security_context()'::regprocedure, 'public.owner_security_activity()'::regprocedure, 'public.owner_security_activity_page(text,integer)'::regprocedure) and prosecdef",
    ),
    0,
    "Data API owner RPCs execute with invoker privileges",
  );

  await asActor("authenticated", ids.authUser);
  assert.equal(
    await count("select app.is_owner()::int"),
    1,
    "trusted allowlist grants ownership",
  );
  await expectError(
    () => db.exec("update app.owner_account set is_active = false"),
    /permission denied/i,
    "session cannot alter trusted assignments",
  );
  await expectError(
    () =>
      db.exec(
        "insert into app.audit_event (action, entity_type) values ('login', 'auth')",
      ),
    /permission denied/i,
    "session cannot fabricate a durable audit entry",
  );

  await asPostgres();
  await db.query(
    "insert into auth.audit_log_entries (payload, created_at) values ($1, now())",
    [
      JSON.stringify({
        actor_id: ids.authUser,
        action: "login",
        actor_username: "example.invalid",
      }),
    ],
  );
  await asActor("authenticated", ids.authUser);
  const activity = (
    await db.query("select * from public.owner_security_activity()")
  ).rows;
  assert.deepEqual(Object.keys(activity[0]).sort(), ["action", "occurred_at"]);
  assert.equal(activity[0].action, "login");

  await asPostgres();
  await db.query(
    "insert into auth.audit_log_entries (payload, created_at) select $1, now() from generate_series(1, 11)",
    [
      JSON.stringify({
        actor_id: ids.authUser,
        action: "verification_attempted",
        actor_username: "example.invalid",
      }),
    ],
  );
  await db.query(
    "insert into auth.audit_log_entries (payload, created_at) values ($1, now())",
    [
      JSON.stringify({
        actor_id: "different",
        action: "verification_attempted",
      }),
    ],
  );
  const securityActivity = async (action, page) =>
    (
      await db.query(
        "select public.owner_security_activity_page($1,$2) as result",
        [action, page],
      )
    ).rows[0].result;
  await asActor("authenticated", ids.authUser);
  const firstSecurityPage = await securityActivity("verification_attempted", 1);
  assert.equal(firstSecurityPage.total, 11);
  assert.equal(firstSecurityPage.events.length, 10);
  const secondSecurityPage = await securityActivity(
    "verification_attempted",
    50,
  );
  assert.equal(secondSecurityPage.page, 2);
  assert.equal(secondSecurityPage.events.length, 1);
  assert.deepEqual(Object.keys(secondSecurityPage.events[0]).sort(), [
    "action",
    "occurred_at",
  ]);

  await asActor("authenticated", ids.authUser, "aal1");
  assert.equal(await securityActivity("", 1), null);
  assert.equal(
    (await db.query("select public.owner_security_context() as state")).rows[0]
      .state,
    "aal1",
  );
  assert.equal(
    await count("select count(*) from public.owner_security_activity()"),
    0,
  );
  assert.equal(
    await count("select count(*) from app.content_item where id = $1", [
      ids.draftItem,
    ]),
    0,
  );
  await expectError(
    () => db.query("select app.publish_content_item($1, 1)", [ids.draftItem]),
    /owner authorization required/i,
    "owner at AAL1 cannot publish",
  );

  for (const [description, alter, revert] of [
    [
      "downgraded session",
      "update auth.sessions set aal = 'aal1'",
      "update auth.sessions set aal = 'aal2'",
    ],
    [
      "expired session",
      "update auth.sessions set not_after = now() - interval '1 minute'",
      "update auth.sessions set not_after = null",
    ],
    [
      "banned identity",
      "update auth.users set banned_until = now() + interval '1 minute'",
      "update auth.users set banned_until = null",
    ],
    [
      "soft-deleted identity",
      "update auth.users set deleted_at = now()",
      "update auth.users set deleted_at = null",
    ],
    [
      "inactive owner",
      `update app.owner_account set is_active = false where id = '${ids.account}'`,
      `update app.owner_account set is_active = true where id = '${ids.account}'`,
    ],
  ]) {
    await asPostgres();
    await db.exec(alter);
    await asActor("authenticated", ids.authUser);
    assert.equal(await count("select app.is_owner()::int"), 0, description);
    assert.equal(
      await count("select count(*) from public.owner_security_activity()"),
      0,
      description,
    );
    await asPostgres();
    await db.exec(revert);
  }
  for (const session of ["invalid", "20000000-0000-4000-8000-000000000004"]) {
    await asActor("authenticated", ids.authUser, "aal2", session);
    assert.equal(
      (await db.query("select public.owner_security_context() as state"))
        .rows[0].state,
      "denied",
    );
  }

  // Unrelated authenticated user negative authorization checks
  await asActor("authenticated", ids.unrelatedAuthUser);
  assert.equal(
    await count("select count(*) from public.owner_security_activity()"),
    0,
  );
  assert.equal(
    await count("select app.is_owner()::int"),
    0,
    "an unknown authenticated account is not an owner",
  );
  assert.equal(
    await count("select count(*) from app.content_item where id = $1", [
      ids.draftItem,
    ]),
    0,
    "unrelated authenticated user cannot read draft content items",
  );
  assert.equal(
    await count("select count(*) from app.audit_event"),
    0,
    "unrelated authenticated user cannot read audit events",
  );
  assert.equal(
    await count("select count(*) from app.translation_review"),
    0,
    "unrelated authenticated user cannot read translation reviews",
  );
  assert.equal(
    await count(
      "select count(*) from app.site_setting where key = 'admin_maintenance_mode'",
    ),
    0,
    "unrelated authenticated user cannot read non-public site settings",
  );
  await expectError(
    () =>
      db.exec(
        "insert into app.content_item (kind, slug) values ('project', 'unauth-insert')",
      ),
    /row-level security/i,
    "unrelated authenticated user is blocked from inserting content by RLS",
  );
  await expectError(
    () => db.query("select app.publish_content_item($1, 1)", [ids.draftItem]),
    /owner authorization required/i,
    "unrelated authenticated user cannot call publish_content_item",
  );
  await expectError(
    () => db.query("select app.create_seo_draft()"),
    /owner authorization required/i,
    "unrelated authenticated user cannot call create_seo_draft",
  );
  await expectError(
    () => db.query("select app.restore_default_appearance()"),
    /owner authorization required/i,
    "unrelated authenticated user cannot call restore_default_appearance",
  );
  await asPostgres();
  await db.query("insert into auth.users (id) values ($1)", [
    ids.unrelatedAuthUser,
  ]);
  await db.query(
    `insert into app.owner_account (auth_user_id, display_name, role)
     values ($1, 'Fixture Editor', 'editor')`,
    [ids.unrelatedAuthUser],
  );
  await asActor("authenticated", ids.unrelatedAuthUser);
  assert.equal(
    await count("select app.is_owner()::int"),
    0,
    "editors have no owner authority",
  );

  // Storage isolation & media derivative withdrawal
  await asPostgres();
  await db.exec(`
    insert into storage.objects (bucket_id, name)
    values ('eng-bz-public-media', 'public/project.webp'),
           ('eng-bz-originals', 'private/record.pdf'),
           ('eng-bz-portraits', 'private/portrait-original.png'),
           ('eng-bz-shared-documents', 'shared/transcript.pdf')
  `);
  await asActor("anon");
  for (const operation of [
    "",
    "object.list",
    "object.sign",
    "object.sign_many",
  ]) {
    await asStorageOperation(operation);
    assert.equal(
      await count("select count(*) from storage.objects"),
      0,
      `anonymous storage does not authorize ${operation || "unspecified operation"}`,
    );
  }
  await asStorageOperation("object.get_authenticated");
  const objects = await db.query("select bucket_id, name from storage.objects");
  assert.equal(
    objects.rows.length,
    1,
    "anon reads only approved public derivatives",
  );
  assert.equal(objects.rows[0].bucket_id, "eng-bz-public-media");

  await asActor("authenticated", ids.unrelatedAuthUser);
  await asStorageOperation("object.get_authenticated");
  const unauthObjects = await db.query(
    "select bucket_id, name from storage.objects",
  );
  assert.equal(
    unauthObjects.rows.length,
    1,
    "unrelated authenticated user cannot read private buckets",
  );

  // Withdraw public media derivative and verify immediate storage + view removal
  await asPostgres();
  await db.exec(`
    update app.media_asset
    set status = 'withdrawn'
    where id = '${ids.publicMedia}';
  `);
  await asActor("anon");
  await asStorageOperation("object.get_authenticated");
  assert.equal(
    await count("select count(*) from storage.objects"),
    0,
    "withdrawing public derivative immediately removes anonymous storage read access",
  );
  assert.equal(
    await count("select count(*) from public.public_media where id = $1", [
      ids.publicMedia,
    ]),
    0,
    "withdrawing public derivative immediately removes it from public_media",
  );
  await asPostgres();
  await db.query("delete from auth.users where id = $1", [ids.authUser]);
  await asActor("authenticated", ids.authUser);
  assert.equal(
    await count("select app.is_owner()::int"),
    0,
    "stale claims for a deleted Auth user do not retain owner authority",
  );

  console.log(
    "Security posture, grants, negative auth and storage policies verified.",
  );
}

try {
  await applyMigrations();
  await seedContent();
  await testContentPublication();
  await testAppearancePublication();
  await testSeoAndSiteSettings();
  await testPortraitAndShareLinks();
  await testSecurityPosture();
  console.log("Database verification passed.");
} finally {
  await db.close();
}

import sharp from "sharp";
/**
 * Hosted integration verification against the authorized Supabase project.
 *
 * Uses the isolated personal profile under SUPABASE_HOME (never default
 * credentials, never the excluded Union account), resolves Supabase CLI 3.5.0
 * directly on Windows without shell invocation, verifies all applied
 * migrations and catalog invariants, exercises real hosted Auth, Data API,
 * Storage, RLS, CDN/signed-URL behavior, and Security Advisor using synthetic
 * records only, and removes every created synthetic resource in FK order.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { postgresClaims, reachSyntheticAal2 } from "./synthetic-totp.mjs";
import {
  exerciseHostedCard,
  exerciseHostedContact,
  exerciseHostedGitHub,
} from "./phase10-hosted-exercise.mjs";
import {
  attestCvExport,
  attestVaultDocumentRendition,
  attestVaultUpload,
} from "../src/lib/vault/attestation.ts";
import {
  exerciseAdminData,
  exerciseAdminPortrait,
} from "./admin-data-exercise.mjs";
import defaultAppearance from "../src/lib/design/default-appearance.json" with { type: "json" };
import { fetchPublishedAppearance } from "../src/lib/design/repository.ts";
import defaultSeo from "../src/lib/seo/default-seo.json" with { type: "json" };
import { fetchPublishedSeo } from "../src/lib/seo/repository.ts";
import {
  createSupabasePublicReader,
  readContentProvider,
} from "../src/lib/supabase/content-adapter.ts";
import {
  readSupabaseEnvironment,
  requireSupabaseEnvironment,
} from "../src/lib/supabase/environment.ts";

const EXPECTED_ORG_ID = "amscqxuqtpzucemrgkzg";
const EXPECTED_ORG_NAME = "eng-BZ";
const EXPECTED_PROJECT_REF = "dmzpwdivmcpdujscsnow";
const EXPECTED_PROJECT_NAME = "eng-bz-platform";
const EXPECTED_REGION = "eu-central-1";
const EXPECTED_ORIGIN = `https://${EXPECTED_PROJECT_REF}.supabase.co`;
const EXPECTED_CLI_VERSION = "3.5.0";
const EXPECTED_USERNAME = "Bashar-ALZURAIQI";
const arguments_ = process.argv.slice(2);
assert.ok(
  arguments_.length === 0 ||
    (arguments_.length === 1 && arguments_[0] === "--exercise"),
  "Usage: npm run db:hosted [-- --exercise]",
);
const exercise = arguments_[0] === "--exercise";

const APPEARANCE_BASELINE_ID = "00000000-0000-4000-8000-000000000002";
const SEO_BASELINE_ID = "00000000-0000-4000-8000-000000000101";

function redactSecrets(text) {
  return String(text)
    .replace(/\beyJ[\w-]+\.eyJ[\w-]+\.[\w-]+\b/g, "[REDACTED_JWT]")
    .replace(/\bsb_secret_[\w-]+\b/g, "[REDACTED_SECRET_KEY]")
    .replace(/\bsb_publishable_[\w-]+\b/g, "[REDACTED_PUBLISHABLE_KEY]")
    .replace(/\bsbp_[\w-]+\b/g, "[REDACTED_TOKEN]");
}

function assertNoOverridingAuthEnv() {
  const forbidden = [
    "SUPABASE_ACCESS_TOKEN",
    "SUPABASE_PROFILE",
    "SUPABASE_DB_PASSWORD",
    "SUPABASE_SERVICE_ROLE_KEY",
  ];
  for (const name of forbidden) {
    if (process.env[name]) {
      throw new Error(
        `Refusing to run while overriding auth variable ${name} is set.`,
      );
    }
  }
}

function resolveIsolatedProfile() {
  const localAppData = process.env.LOCALAPPDATA;
  const expectedHome = localAppData
    ? join(localAppData, "eng-bz", "supabase")
    : "";
  const supabaseHome = process.env.SUPABASE_HOME;
  assert.ok(
    supabaseHome &&
      expectedHome &&
      supabaseHome.toLowerCase() === expectedHome.toLowerCase() &&
      existsSync(supabaseHome),
    "Isolated SUPABASE_HOME directory is required.",
  );
  const profilePath = join(supabaseHome, "eng-bz.yaml");
  assert.ok(
    existsSync(profilePath),
    `Explicit profile file not found at ${profilePath}.`,
  );
  return { supabaseHome, profilePath };
}

function resolveSupabaseInvocation() {
  const binaryName = process.platform === "win32" ? "supabase.exe" : "supabase";
  const npxCache = process.env.LOCALAPPDATA
    ? join(process.env.LOCALAPPDATA, "npm-cache", "_npx")
    : "";

  if (npxCache && existsSync(npxCache)) {
    for (const hashDir of readdirSync(npxCache)) {
      const pkgFile = join(
        npxCache,
        hashDir,
        "node_modules",
        "supabase",
        "package.json",
      );
      if (!existsSync(pkgFile)) continue;
      try {
        const pkg = JSON.parse(readFileSync(pkgFile, "utf8"));
        if (pkg.version !== EXPECTED_CLI_VERSION) continue;
        const binDir = join(npxCache, hashDir, "node_modules", "@supabase");
        if (existsSync(binDir)) {
          for (const archPkg of readdirSync(binDir)) {
            const candidate = join(binDir, archPkg, "bin", binaryName);
            if (existsSync(candidate)) {
              const versionOut = execFileSync(candidate, ["--version"], {
                encoding: "utf8",
                shell: false,
              }).trim();
              if (versionOut.includes(EXPECTED_CLI_VERSION)) {
                return { command: candidate, prefixArgs: [] };
              }
            }
          }
        }
      } catch {
        // Continue checking remaining cache entries.
      }
    }
  }

  const npxCli = join(
    dirname(process.execPath),
    "node_modules",
    "npm",
    "bin",
    "npx-cli.js",
  );
  if (existsSync(npxCli)) {
    return {
      command: process.execPath,
      prefixArgs: [npxCli, `supabase@${EXPECTED_CLI_VERSION}`],
    };
  }

  const fallback = process.platform === "win32" ? "supabase.exe" : "supabase";
  const versionOut = execFileSync(fallback, ["--version"], {
    encoding: "utf8",
    shell: false,
  }).trim();
  assert.ok(
    versionOut.includes(EXPECTED_CLI_VERSION),
    `Supabase CLI ${EXPECTED_CLI_VERSION} is required.`,
  );
  return { command: fallback, prefixArgs: [] };
}

assertNoOverridingAuthEnv();
const { supabaseHome, profilePath } = resolveIsolatedProfile();
const cli = resolveSupabaseInvocation();

function runSupabaseCli(args, { parseJson = true } = {}) {
  const fullArgs = [...cli.prefixArgs, ...args, "--profile", profilePath];
  try {
    const stdout = execFileSync(cli.command, fullArgs, {
      encoding: "utf8",
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        SUPABASE_HOME: supabaseHome,
      },
      maxBuffer: 16 * 1024 * 1024,
    });
    if (!parseJson) return stdout.trim();
    const jsonStart = stdout.indexOf("{");
    assert.ok(jsonStart >= 0, "Expected JSON output from Supabase CLI.");
    return JSON.parse(stdout.slice(jsonStart));
  } catch (error) {
    const detail = redactSecrets(
      `${error.stderr ?? ""}\n${error.stdout ?? ""}\n${error.message ?? ""}`,
    );
    throw new Error(
      `Supabase CLI failed (${args.slice(0, 2).join(" ")}): ${detail}`,
    );
  }
}

const sqlScratchDir = mkdtempSync(join(tmpdir(), "eng-bz-hosted-sql-"));
let sqlCounter = 0;

function runHostedSql(
  label,
  statement,
  { readOnly = false, expectedError } = {},
) {
  sqlCounter += 1;
  const sqlFile = join(sqlScratchDir, `q-${sqlCounter}.sql`);
  writeFileSync(sqlFile, `${statement.trim()}\n`, { mode: 0o600 });
  const args = [
    "db",
    "query",
    `--remote=${EXPECTED_PROJECT_REF}`,
    "--output-format",
    "json",
    "--file",
    sqlFile,
    readOnly ? "--read-only" : "--yes",
  ];
  try {
    const result = runSupabaseCli(args, { parseJson: true });
    assert.equal(
      expectedError,
      undefined,
      `${label}: expected error did not occur`,
    );
    return result.rows ?? [];
  } catch (error) {
    if (expectedError && expectedError.test(error.message)) {
      return null;
    }
    throw new Error(`${label}: ${redactSecrets(error.message)}`);
  } finally {
    rmSync(sqlFile, { force: true });
  }
}

function checked(result, label) {
  if (result.error) {
    throw new Error(
      `${label}: ${result.error.code ?? result.error.statusCode ?? result.error.name ?? result.error.message}`,
    );
  }
  return result.data;
}

function makeClient(key) {
  return createClient(EXPECTED_ORIGIN, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

const created = {
  authUserIds: [],
  ownerAccountId: null,
  itemIds: [],
  mediaAssetIds: [],
  portraitRevisionIds: [],
  documentIds: [],
  appearanceRevisionIds: [],
  seoRevisionIds: [],
  storageObjects: [],
};

let service = null;
let exitCode = 0;
let catalogVerified = false;

try {
  // 1. Read-only identity, org, project, and migration gate
  const identity = runSupabaseCli(["whoami", "--output-format", "json"]);
  assert.ok(
    identity.username === EXPECTED_USERNAME,
    "The authenticated Supabase profile must be the approved personal account.",
  );
  const orgs = runSupabaseCli(["orgs", "list", "--output-format", "json"]);
  assert.ok(
    Array.isArray(orgs.organizations) &&
      orgs.organizations.length === 1 &&
      orgs.organizations[0].id === EXPECTED_ORG_ID &&
      orgs.organizations[0].name === EXPECTED_ORG_NAME,
    "The isolated profile must have access only to the approved organization.",
  );

  const projects = runSupabaseCli([
    "projects",
    "list",
    "--output-format",
    "json",
  ]);
  const targetProject = (projects.projects ?? []).find(
    (p) => p.ref === EXPECTED_PROJECT_REF,
  );
  assert.ok(targetProject, "Authorized project eng-bz-platform not found.");
  assert.equal(targetProject.organization_id, EXPECTED_ORG_ID);
  assert.equal(targetProject.name, EXPECTED_PROJECT_NAME);
  assert.equal(targetProject.region, EXPECTED_REGION);
  assert.equal(targetProject.status, "ACTIVE_HEALTHY");

  const migList = runSupabaseCli([
    "migration",
    "list",
    `--remote=${EXPECTED_PROJECT_REF}`,
    "--output-format",
    "json",
  ]);
  const localMigrations = readdirSync(
    new URL("../supabase/migrations/", import.meta.url),
  )
    .filter((f) => f.endsWith(".sql"))
    .map((f) => f.split("_")[0])
    .sort();
  const remoteMigrations = (migList.migrations ?? [])
    .map((m) => m.remote)
    .filter(Boolean)
    .sort();
  assert.deepEqual(
    remoteMigrations,
    localMigrations,
    "Hosted migration history must match every local migration.",
  );

  // 2. Verify catalog invariants and zero pre-existing test artifacts (read-only)
  const [catalogRow] = runHostedSql(
    "catalog inspection",
    `
    select json_build_object(
      'version', current_setting('server_version'),
      'tables', (select count(*) from pg_tables where schemaname = 'app'),
      'rls', (select count(*) from pg_tables where schemaname = 'app' and rowsecurity),
      'foreignKeys', (select count(*) from pg_constraint where connamespace = 'app'::regnamespace and contype = 'f'),
      'invalidForeignKeys', (select count(*) from pg_constraint where connamespace = 'app'::regnamespace and contype = 'f' and not convalidated),
      'views', (select array_agg(relname order by relname) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'v' and reloptions @> array['security_invoker=true']),
      'publicTables', (select count(*) from pg_tables where schemaname = 'public'),
      'buckets', (select count(*) from storage.buckets where id like 'eng-bz-%' and not public),
      'unpinnedFunctions', (
        select coalesce(array_agg(p.proname order by p.proname), '{}')
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'app'
          and not exists (
            select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%'
          )
      ),
      'authUsers', (select count(*) from auth.users),
      'ownerAccounts', (select count(*) from app.owner_account),
      'contentItems', (select count(*) from app.content_item),
      'storageObjects', (select count(*) from storage.objects where bucket_id like 'eng-bz-%')
    ) as report;
    `,
    { readOnly: true },
  );
  const catalog = catalogRow.report;
  assert.equal(catalog.tables, 66);
  assert.equal(catalog.rls, 66);
  assert.equal(catalog.foreignKeys, 102);
  assert.equal(catalog.invalidForeignKeys, 0);
  assert.equal(catalog.views.length, 32);
  assert.ok(catalog.views.includes("public_content_attachments"));
  assert.equal(catalog.publicTables, 0);
  assert.equal(catalog.buckets, 5);
  assert.deepEqual(catalog.unpinnedFunctions, []);
  assert.equal(
    catalog.authUsers,
    0,
    "Expected clean auth.users before hosted suite",
  );
  assert.equal(
    catalog.ownerAccounts,
    0,
    "Expected clean app.owner_account before hosted suite",
  );
  assert.equal(
    catalog.contentItems,
    0,
    "Expected clean app.content_item before hosted suite",
  );
  assert.equal(
    catalog.storageObjects,
    0,
    "Expected clean storage.objects before hosted suite",
  );
  catalogVerified = true;

  console.log(
    `Verified hosted identity (${EXPECTED_ORG_NAME} / ${EXPECTED_PROJECT_NAME} / ${EXPECTED_PROJECT_REF}), PostgreSQL ${catalog.version} (${targetProject.database?.version}), ${remoteMigrations.length} migrations, ${catalog.rls} RLS tables, ${catalog.foreignKeys} validated FKs, ${catalog.views.length} security-invoker views, ${catalog.buckets} private buckets.`,
  );

  if (exercise) {
    // 3. Retrieve project API keys in memory only (never written or logged)
    const keysPayload = runSupabaseCli([
      "projects",
      "api-keys",
      `--remote=${EXPECTED_PROJECT_REF}`,
      "--reveal",
      "--output-format",
      "json",
    ]);
    const keys = keysPayload.keys ?? [];
    const anonKey =
      keys.find((k) => k.type === "publishable")?.api_key ??
      keys.find((k) => k.type === "legacy" && k.name === "anon")?.api_key;
    const serviceKey =
      keys.find((k) => k.type === "secret")?.api_key ??
      keys.find((k) => k.type === "legacy" && k.name === "service_role")
        ?.api_key;
    assert.ok(
      anonKey && serviceKey,
      "Hosted API keys must be available in memory.",
    );

    const anonymous = makeClient(anonKey);
    service = makeClient(serviceKey);
    const authSettings = await fetch(
      new URL("/auth/v1/settings", EXPECTED_ORIGIN),
      {
        headers: { apikey: anonKey },
        redirect: "error",
        cache: "no-store",
      },
    );
    assert.ok(authSettings.ok, "Hosted Auth capability settings are readable");
    const { disable_signup: registrationDisabled } = await authSettings.json();
    assert.equal(typeof registrationDisabled, "boolean");
    console.log(
      `Hosted Auth registration disabled: ${registrationDisabled}. This exercise leaves provider settings unchanged.`,
    );

    // Check Data API views anonymously and verify graphql_public exposes no content tables.
    for (const view of catalog.views) {
      checked(
        await anonymous.from(view).select("*").limit(1),
        `anon view ${view}`,
      );
    }
    const graphqlTableProbe = await anonymous
      .schema("graphql_public")
      .from("public_content")
      .select("*");
    assert.ok(
      graphqlTableProbe.error,
      "graphql_public must not expose content views",
    );

    // 3b. Application connectivity & typed contract verification against hosted project
    const validEnv = readSupabaseEnvironment({
      SUPABASE_URL: EXPECTED_ORIGIN,
      SUPABASE_PROJECT_REF: EXPECTED_PROJECT_REF,
      SUPABASE_ANON_KEY: anonKey,
    });
    assert.equal(validEnv.configured, true, "Hosted public env must validate");
    assert.throws(
      () =>
        requireSupabaseEnvironment({
          SUPABASE_URL: EXPECTED_ORIGIN,
          SUPABASE_PROJECT_REF: "wrongprojectref00000",
          SUPABASE_ANON_KEY: anonKey,
        }),
      /SUPABASE_URL|configured/i,
      "Mismatched project reference must fail closed",
    );
    assert.equal(
      readContentProvider({ ENG_BZ_CONTENT_PROVIDER: "supabase" }),
      "supabase",
    );
    const appReader = createSupabasePublicReader(anonymous);
    assert.deepEqual(await appReader.listPublishedProjects(), []);
    assert.deepEqual(await appReader.listPublishedEducation(), []);
    assert.deepEqual(await appReader.listPublishedResearch(), []);
    assert.deepEqual(await appReader.listPublishedCredentials(), []);
    assert.deepEqual(await appReader.listPublishedJourney(), []);
    assert.deepEqual(await appReader.listSitemapEntries(), []);

    const hostedAppearance = await fetchPublishedAppearance(anonymous);
    assert.equal(hostedAppearance.revisionId, APPEARANCE_BASELINE_ID);
    assert.deepEqual(hostedAppearance.config, defaultAppearance);

    const hostedSeo = await fetchPublishedSeo(anonymous);
    assert.equal(hostedSeo.revisionId, SEO_BASELINE_ID);
    assert.equal(hostedSeo.config.indexingPolicy.allowIndexing, false);
    assert.deepEqual(hostedSeo.config, defaultSeo);
    console.log(
      "Application connectivity, project-reference guard, empty public projections, Appearance baseline, and non-indexable SEO contract verified against hosted database.",
    );

    // 4. Create synthetic Auth identities and allowlist
    const run = randomUUID();
    async function createActor(name) {
      const email = `${name}-${run}@example.com`;
      const password = randomBytes(32).toString("base64url");
      const { user } = checked(
        await service.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
        }),
        `create synthetic Auth user (${name})`,
      );
      created.authUserIds.push(user.id);
      const client = makeClient(anonKey);
      const session = checked(
        await client.auth.signInWithPassword({ email, password }),
        `sign in synthetic user (${name})`,
      );
      const signedIn = checked(
        await client.auth.getUser(),
        `getUser (${name})`,
      );
      assert.equal(signedIn.user.id, user.id);
      assert.equal(session.user.id, user.id);
      return { id: user.id, client };
    }

    const owner = await createActor("owner");
    const unrelated = await createActor("unrelated");

    const account = randomUUID();
    const item = randomUUID();
    const privateItem = randomUUID();
    const slug = `hosted-integration-${run}`;
    created.ownerAccountId = account;
    created.itemIds.push(item, privateItem);
    let ownerClaims;

    const asOwnerSql = (label, statement, expectedError) =>
      runHostedSql(
        label,
        `
      begin;
      set local role authenticated;
      select set_config('request.jwt.claims', '${postgresClaims(ownerClaims)}', true);
      ${statement}
      commit;
      `,
        { expectedError },
      );

    runHostedSql(
      "seed synthetic owner and draft items",
      `
    insert into app.owner_account (id, auth_user_id, display_name)
    values ('${account}', '${owner.id}', 'Synthetic Hosted Owner');
    insert into app.content_item (id, kind, slug, visibility)
    values ('${item}', 'project', '${slug}', 'public_view_only'),
           ('${privateItem}', 'article', '${slug}-private', 'private');
    insert into app.project (content_item_id, category)
    values ('${item}', 'web_platform');
    `,
    );

    // 5. Private-schema, privileged-function, and unauthorized write denials
    assert.ok((await anonymous.rpc("owner_security_context")).error);
    assert.equal(
      checked(
        await owner.client.rpc("owner_security_context"),
        "owner AAL1 context",
      ),
      "aal1",
    );
    assert.equal(
      checked(
        await unrelated.client.rpc("owner_security_context"),
        "unrelated Auth context",
      ),
      "denied",
    );
    checked(
      await unrelated.client.auth.updateUser({ data: { role: "owner" } }),
      "untrusted editable metadata fixture",
    );
    assert.equal(
      checked(
        await unrelated.client.rpc("owner_security_context"),
        "context after editable metadata change",
      ),
      "denied",
    );
    assert.deepEqual(
      checked(
        await owner.client.rpc("owner_security_activity"),
        "AAL1 security activity denial",
      ),
      [],
    );
    ownerClaims = checked(
      await owner.client.auth.getClaims(),
      "verify hosted password-session claims",
    ).claims;
    asOwnerSql(
      "AAL1 publication denial",
      `select app.publish_content_item('${item}', 1);`,
      /owner authorization required/i,
    );
    assert.ok(
      (
        await owner.client.storage
          .from("eng-bz-originals")
          .upload(`${run}/denied.pdf`, "fictional", {
            contentType: "application/pdf",
          })
      ).error,
    );
    ({ claims: ownerClaims } = await reachSyntheticAal2(owner.client, checked));
    await exerciseHostedContact({
      owner: owner.client,
      unrelated: unrelated.client,
      anonymous,
      sql: runHostedSql,
      checked,
    });
    await exerciseHostedGitHub({
      owner: owner.client,
      anonymous,
      sql: runHostedSql,
      checked,
    });
    assert.equal(
      checked(
        await owner.client.rpc("owner_security_context"),
        "owner AAL2 context",
      ),
      "aal2",
    );
    const published = (client, id = item) =>
      client
        .from("public_content")
        .select("locale,title")
        .eq("item_id", id)
        .order("locale");

    for (const reader of [anonymous, unrelated.client, owner.client]) {
      assert.deepEqual(checked(await published(reader), "draft hidden"), []);
      assert.ok(
        (await reader.schema("app").from("content_item").select("id")).error,
        "app schema must remain unexposed",
      );
      assert.ok(
        (
          await reader.rpc("publish_content_item", {
            p_item_id: item,
            p_revision: 1,
          })
        ).error,
        "publish_content_item must remain excluded from public RPC",
      );
      assert.ok(
        (
          await reader.rpc("redeem_share_link", {
            p_token_hash: "0".repeat(64),
          })
        ).error,
        "redeem_share_link must remain excluded from public RPC",
      );
    }

    // Unauthorized Data API writes denied for anonymous and unrelated authenticated users
    for (const [label, reader] of [
      ["anon", anonymous],
      ["unrelated", unrelated.client],
    ]) {
      const viewInsert = await reader.from("public_content").insert({
        item_id: item,
        locale: "en",
        title: "Unauthorized",
      });
      assert.ok(viewInsert.error, `${label} cannot write to public_content`);
      const appWrite = await reader
        .schema("app")
        .from("content_item")
        .insert({ kind: "project", slug: `bad-${run}` });
      assert.ok(appWrite.error, `${label} cannot write to app.content_item`);
    }

    // Unrelated authenticated user cannot invoke owner-only SQL functions
    runHostedSql(
      "unrelated cannot publish content",
      `
    begin;
    set local role authenticated;
    select set_config('request.jwt.claims', '{"sub":"${unrelated.id}","role":"authenticated"}', true);
    select app.publish_content_item('${item}', 1);
    commit;
    `,
      { expectedError: /owner authorization required/ },
    );

    // 6. Atomic EN/AR/TR publication and withdrawal
    for (const locale of ["en", "ar", "tr"]) {
      asOwnerSql(
        `add and approve ${locale}`,
        `
      with translated as (
        insert into app.content_translation (content_item_id, locale, revision, title, complete)
        values ('${item}', '${locale}', 1, 'Hosted Synthetic ${locale}', true)
        returning id
      )
      insert into app.translation_review (content_translation_id, revision, decision, reviewer_account_id)
      select id, 1, 'approved', '${account}' from translated;
      `,
      );
      if (locale !== "tr") {
        asOwnerSql(
          `reject partial publication after ${locale}`,
          `select app.publish_content_item('${item}', 1);`,
          /incomplete or unreviewed/,
        );
      }
    }
    asOwnerSql(
      "publish complete EN/AR/TR item",
      `select app.publish_content_item('${item}', 1);`,
    );
    const portfolio = (audience) =>
      anonymous.rpc("portfolio_audience_records", {
        p_audience: audience,
        p_locale: "tr",
      });
    const professional = { p_audience: "professional", p_records: [item] };
    assert.equal(
      (await unrelated.client.rpc("portfolio_save", professional)).error?.code,
      "42501",
    );
    checked(
      await owner.client.rpc("portfolio_save", professional),
      "Publish professional selection",
    );
    assert.equal(
      checked(await portfolio("professional"), "Read professional selection")[0]
        .item_id,
      item,
    );
    assert.deepEqual(
      checked(await portfolio("academic"), "Isolate academic selection"),
      [],
    );
    const draft = checked(
      await owner.client.rpc("portfolio_prepare", {
        p_audience: "academic",
        p_records: [item],
        p_featured: [item],
      }),
      "Save private academic draft",
    );
    const preview = {
      p_audience: "academic",
      p_revision: draft,
      p_locale: "ar",
    };
    assert.equal(
      checked(
        await owner.client.rpc("portfolio_preview", preview),
        "Preview private academic draft",
      ).records[0].title,
      "Hosted Synthetic ar",
    );
    assert.equal(
      checked(
        await unrelated.client.rpc("portfolio_preview", preview),
        "Deny unrelated preview",
      ),
      null,
    );
    assert.ok((await anonymous.rpc("portfolio_preview", preview)).error);
    assert.deepEqual(
      checked(await portfolio("academic"), "Keep draft out of public data"),
      [],
    );
    const academic = checked(
      await owner.client.rpc("portfolio_activate", {
        p_audience: "academic",
        p_revision: draft,
      }),
      "Activate academic draft",
    );
    const emptyAcademic = checked(
      await owner.client.rpc("portfolio_save", {
        p_audience: "academic",
        p_records: [],
        p_expected: academic,
      }),
      "Withdraw academic composition",
    );
    const restoredAcademic = checked(
      await owner.client.rpc("portfolio_activate", {
        p_audience: "academic",
        p_revision: academic,
        p_expected: emptyAcademic,
      }),
      "Restore academic composition",
    );
    assert.equal(
      checked(await portfolio("academic"), "Read featured academic record")[0]
        .featured,
      true,
    );
    assert.equal(
      (
        await owner.client.rpc("portfolio_publish", {
          p_audience: "academic",
          p_expected: restoredAcademic,
          p_records: [item],
          p_featured: [],
          p_cv_attachment: randomUUID(),
          p_cv_access: "public_download",
        })
      ).error?.code,
      "22023",
    );
    assert.equal(
      checked(
        await anonymous.rpc("portfolio_audience_cv", {
          p_audience: "academic",
          p_locale: "tr",
        }),
        "Deny unapproved academic CV",
      ),
      null,
    );

    for (const reader of [anonymous, unrelated.client, owner.client]) {
      const rows = checked(await published(reader), "published projection");
      assert.deepEqual(
        rows.map((r) => r.locale),
        ["en", "ar", "tr"],
      );
      assert.ok(rows.every((r) => r.title === `Hosted Synthetic ${r.locale}`));
      assert.deepEqual(
        checked(await published(reader, privateItem), "private item hidden"),
        [],
      );
    }
    const checks = [
      ["skill", { category: "Synthetic skill", related_records: item }],
      [
        "journey",
        {
          category: "milestone",
          location: "42 Synthetic Lane",
          public_city: "Istanbul",
        },
      ],
      [
        "credential",
        {
          category: "training",
          issuer: "Synthetic issuer",
          credential_id: "SYN-HOSTED-01",
          identifier_public: true,
        },
      ],
    ];
    for (const [kind, fields] of checks) {
      const id = randomUUID();
      created.itemIds.push(id);
      const edit = async (p_action, p_expected, p_data) =>
        checked(
          await owner.client.rpc("admin_edit_record", {
            p_id: id,
            p_action,
            p_expected,
            p_data,
          }),
          `Hosted ${kind} ${p_action}`,
        );
      const read = async () =>
        checked(
          await owner.client.rpc("admin_record", { p_id: id }),
          `Read hosted ${kind}`,
        );
      await edit("create", "1970-01-01T00:00:00Z", {
        id,
        kind,
        slug: `synthetic-portfolio-${id}`,
      });
      await edit("save", (await read()).item.updated_at, {
        metadata: {
          visibility: "public_view_only",
          sort: 0,
          featured: false,
          fields,
        },
        translations: Object.fromEntries(
          ["en", "ar", "tr"].map((locale) => [
            locale,
            {
              title: `Synthetic ${kind} ${locale}`,
              summary: "Synthetic verification record",
              body: { blocks: [] },
            },
          ]),
        ),
      });
      for (const locale of ["en", "ar", "tr"]) {
        const draftRecord = await read();
        await edit("review", draftRecord.item.updated_at, {
          revision: draftRecord.revision,
          locale,
        });
      }
      const ready = await read();
      await edit("publish", ready.item.updated_at, {
        revision: ready.revision,
      });
      if (kind === "skill") {
        const evidence = checked(
          await anonymous.rpc("portfolio_related_records", {
            p_sources: [id],
            p_locale: "ar",
          }),
          "Read canonical Arabic evidence",
        );
        assert.equal(evidence[0].title, "Hosted Synthetic ar");
      }
      if (kind === "journey") {
        const journey = checked(
          await anonymous
            .from("public_journey")
            .select("location")
            .eq("id", id)
            .eq("locale", "tr")
            .single(),
          "Read approved coarse location",
        );
        assert.equal(journey.location, "Istanbul");
      }
      if (kind === "credential") {
        const credential = checked(
          await anonymous
            .from("public_credentials")
            .select("credential_id")
            .eq("id", id)
            .eq("locale", "tr")
            .single(),
          "Read approved credential identifier",
        );
        assert.equal(credential.credential_id, "SYN-HOSTED-01");
      }
    }

    asOwnerSql(
      "withdraw published item",
      `select app.unpublish_content_item('${item}');`,
    );
    assert.deepEqual(
      checked(
        await anonymous.rpc("portfolio_related_records", {
          p_sources: [created.itemIds[2]],
          p_locale: "ar",
        }),
        "Hide withdrawn evidence target",
      ),
      [],
    );
    assert.deepEqual(
      checked(
        await portfolio("professional"),
        "Hide withdrawn portfolio source",
      ),
      [],
    );
    assert.deepEqual(
      checked(await portfolio("academic"), "Hide withdrawn academic source"),
      [],
    );
    assert.deepEqual(
      checked(await published(anonymous), "withdrawn item hidden"),
      [],
    );

    // 7. Appearance and SEO draft, publish, and baseline restoration
    for (const [studio, createExpr, publishFn, restoreFn, trackList] of [
      [
        "appearance",
        "app.create_appearance_draft((select id from app.appearance_preset limit 1))",
        "publish_appearance_revision",
        "restore_default_appearance",
        created.appearanceRevisionIds,
      ],
      [
        "seo",
        "app.create_seo_draft()",
        "publish_seo_revision",
        "restore_default_seo",
        created.seoRevisionIds,
      ],
    ]) {
      const before = checked(
        await anonymous
          .from(`public_${studio}`)
          .select("revision_id,config")
          .single(),
        `${studio} baseline`,
      );
      const [draftRow] = asOwnerSql(
        `${studio} create draft`,
        `select ${createExpr} as draft_id;`,
      );
      const draftId = draftRow.draft_id;
      assert.match(draftId, /^[a-f0-9-]{36}$/);
      trackList.push(draftId);

      const draftIsolation = checked(
        await unrelated.client
          .from(`public_${studio}`)
          .select("revision_id")
          .eq("revision_id", draftId),
        `${studio} draft isolated from unrelated`,
      );
      assert.deepEqual(draftIsolation, []);

      asOwnerSql(
        `${studio} publish draft`,
        `select app.${publishFn}('${draftId}');`,
      );
      const live = checked(
        await anonymous.from(`public_${studio}`).select("revision_id").single(),
        `${studio} live updated`,
      );
      assert.equal(live.revision_id, draftId);

      const [restoreRow] = asOwnerSql(
        `${studio} restore baseline`,
        `select app.${restoreFn}() as restored_id;`,
      );
      if (restoreRow?.restored_id) {
        trackList.push(restoreRow.restored_id);
      }
      const restored = checked(
        await anonymous.from(`public_${studio}`).select("config").single(),
        `${studio} baseline restored`,
      );
      assert.deepEqual(restored.config, before.config);
    }

    console.log(
      "Hosted Auth, Data API isolation, atomic EN/AR/TR publication/withdrawal, and Appearance/SEO lifecycle passed.",
    );

    // 8. Storage: private original, approved derivative, listing/signing denials, withdrawal & CDN checks
    const image = await sharp({
      create: { width: 16, height: 16, channels: 4, background: "#33445588" },
    })
      .webp()
      .toBuffer();
    const checksum = createHash("sha256").update(image).digest("hex");
    const original = randomUUID();
    const derivative = randomUUID();
    const portrait = randomUUID();
    const originalPath = `${run}/original.webp`;
    const derivativePath = `${run}/derivative.webp`;
    const privateBucket = "eng-bz-portraits";
    const publicBucket = "eng-bz-public-media";

    created.mediaAssetIds.push(original, derivative);
    created.portraitRevisionIds.push(portrait);

    for (const [bucket, path] of [
      [privateBucket, originalPath],
      [publicBucket, derivativePath],
    ]) {
      checked(
        await owner.client.storage.from(bucket).upload(path, image, {
          contentType: "image/webp",
          cacheControl: "0",
        }),
        `upload synthetic portrait asset (${bucket})`,
      );
      created.storageObjects.push({ bucket, path });
    }

    runHostedSql(
      "record synthetic portrait metadata",
      `
    insert into app.media_asset (id, kind, status, bucket, object_path, mime_type, byte_size, checksum_sha256, visibility, is_original, approved_at, approved_by)
    values ('${original}', 'portrait', 'approved', '${privateBucket}', '${originalPath}', 'image/webp', ${image.length}, '${checksum}', 'private', true, now(), '${account}'),
           ('${derivative}', 'portrait', 'approved', '${publicBucket}', '${derivativePath}', 'image/webp', ${image.length}, '${checksum}', 'public_view_only', false, now(), '${account}');
    update app.media_asset set derivative_of='${original}',width=16,height=16,derivative_preset='webp-1600-v1' where id='${derivative}';
  update app.media_asset asset set validation_state='validated', attested_storage_id=object.id, attested_storage_version=object.version
  from storage.objects object where asset.id in ('${original}','${derivative}')
    and object.bucket_id=asset.bucket and object.name=asset.object_path;
    insert into app.portrait_revision (id, revision, original_media_asset_id, derivative_media_asset_id, created_by)
    select '${portrait}', coalesce(max(revision), 0) + 1, '${original}', '${derivative}', '${account}'
    from app.portrait_revision;
    `,
    );

    for (const reader of [anonymous, unrelated.client]) {
      assert.ok(
        (await reader.storage.from(privateBucket).download(originalPath)).error,
        "private portrait original must be denied",
      );
      assert.ok(
        (await reader.storage.from(publicBucket).download(derivativePath))
          .error,
        "draft portrait derivative must be denied",
      );
    }

    asOwnerSql(
      "publish portrait derivative",
      `update app.portrait_revision set status = 'published', published_at = now() where id = '${portrait}';`,
    );

    for (const reader of [anonymous, unrelated.client]) {
      const bucket = reader.storage.from(publicBucket);
      const blob = checked(
        await bucket.download(derivativePath),
        "published derivative download",
      );
      assert.deepEqual(Buffer.from(await blob.arrayBuffer()), image);
      assert.deepEqual(
        checked(await bucket.list(run), "public bucket listing denied"),
        [],
      );
      assert.ok(
        (await bucket.createSignedUrl(derivativePath, 60)).error,
        "visitor cannot sign derivative URLs",
      );
    }

    // Probe hosted authenticated-endpoint response & short-lived signed URL before withdrawal
    const preWithdrawSigned = checked(
      await service.storage
        .from(publicBucket)
        .createSignedUrl(derivativePath, 10),
      "issue short signed URL before portrait withdrawal",
    );
    const preWithdrawAuthFetch = await fetch(
      `${EXPECTED_ORIGIN}/storage/v1/object/authenticated/${publicBucket}/${derivativePath}`,
      {
        headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
        cache: "no-store",
      },
    );
    assert.ok(preWithdrawAuthFetch.ok);
    const cdnHeaderSummary = {
      cacheControl: preWithdrawAuthFetch.headers.get("cache-control"),
      cfCacheStatus: preWithdrawAuthFetch.headers.get("cf-cache-status"),
    };

    asOwnerSql(
      "withdraw portrait derivative",
      `update app.portrait_revision set status = 'withdrawn', withdrawn_at = now() where id = '${portrait}';`,
    );

    // Fresh anonymous Storage download and direct authenticated endpoint are immediately denied
    assert.ok(
      (await anonymous.storage.from(publicBucket).download(derivativePath))
        .error,
      "withdrawn derivative download must be denied immediately",
    );
    const postWithdrawDirect = await fetch(
      `${EXPECTED_ORIGIN}/storage/v1/object/authenticated/${publicBucket}/${derivativePath}?cb=${Date.now()}`,
      {
        headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
        cache: "no-store",
      },
    );
    assert.ok(
      !postWithdrawDirect.ok,
      `withdrawn derivative direct object URL must fail (got ${postWithdrawDirect.status})`,
    );

    // Observe whether an already-issued signed URL remains usable until its TTL
    const signedAfterWithdraw = await fetch(preWithdrawSigned.signedUrl, {
      redirect: "error",
      cache: "no-store",
    });
    console.log(
      `Hosted Storage withdrawal & CDN probe: direct authenticated endpoint denied (${postWithdrawDirect.status}); pre-issued 10s signed URL status after withdrawal = ${signedAfterWithdraw.status}; headers = ${JSON.stringify(cdnHeaderSummary)}.`,
    );

    checked(
      await owner.client.storage.from(privateBucket).download(originalPath),
      "owner can still read private original",
    );

    // 9. Restricted share-link expiry, revocation, redemption limits, and signed-URL expiry
    const galleryId = randomUUID();
    const galleryAsset = randomUUID();
    const galleryPath = `${run}/gallery.webp`;
    created.itemIds.push(galleryId);
    created.mediaAssetIds.unshift(galleryAsset);
    created.storageObjects.push({ bucket: publicBucket, path: galleryPath });
    checked(
      await service.storage.from(publicBucket).upload(galleryPath, image, {
        contentType: "image/webp",
      }),
      "Upload synthetic Gallery bytes",
    );
    runHostedSql(
      "Seed approved Gallery derivative fixture",
      `
      insert into app.media_asset(id,kind,status,bucket,object_path,mime_type,byte_size,checksum_sha256,width,height,visibility,is_original,approved_at,approved_by,created_by)
      values ('${galleryAsset}','image','approved','${publicBucket}','${galleryPath}','image/webp',${image.length},'${checksum}',16,16,'public_view_only',false,now(),'${account}','${account}');
      update app.media_asset asset set validation_state='validated',attested_storage_id=object.id,attested_storage_version=object.version
      from storage.objects object where asset.id='${galleryAsset}' and object.bucket_id=asset.bucket and object.name=asset.object_path;
    `,
    );
    const galleryEdit = async (p_action, p_expected, p_data) =>
      checked(
        await owner.client.rpc("admin_edit_record", {
          p_id: galleryId,
          p_action,
          p_expected,
          p_data,
        }),
        `Hosted Gallery ${p_action}`,
      );
    const galleryRead = async () =>
      checked(
        await owner.client.rpc("admin_record", { p_id: galleryId }),
        "Read hosted Gallery fixture",
      );
    await galleryEdit("create", "1970-01-01T00:00:00Z", {
      id: galleryId,
      kind: "gallery",
      slug: `synthetic-gallery-${galleryId}`,
    });
    await galleryEdit("save", (await galleryRead()).item.updated_at, {
      metadata: {
        visibility: "public_view_only",
        featured: false,
        sort: 0,
        fields: { category: "events", location: "42 Synthetic Lane" },
        attachments: [{ id: galleryAsset, access: "public_view_only" }],
      },
      translations: Object.fromEntries(
        ["en", "ar", "tr"].map((locale) => [
          locale,
          {
            title: `Synthetic Gallery ${locale}`,
            summary: `Synthetic caption ${locale}`,
            body: { blocks: [] },
          },
        ]),
      ),
    });
    const galleryQuery = () =>
      anonymous
        .from("public_gallery")
        .select("category,location,media_asset_id,title,summary")
        .eq("id", galleryId)
        .eq("locale", "ar");
    assert.deepEqual(
      checked(await galleryQuery(), "Gallery draft stays private"),
      [],
    );
    for (const locale of ["en", "ar", "tr"]) {
      const current = await galleryRead();
      await galleryEdit("review", current.item.updated_at, {
        locale,
        revision: current.revision,
      });
    }
    const reviewedGallery = await galleryRead();
    await galleryEdit("publish", reviewedGallery.item.updated_at, {
      revision: reviewedGallery.revision,
    });
    assert.deepEqual(
      checked(await galleryQuery(), "Read approved Arabic Gallery projection"),
      [
        {
          category: "events",
          location: null,
          media_asset_id: galleryAsset,
          title: "Synthetic Gallery ar",
          summary: "Synthetic caption ar",
        },
      ],
    );
    await galleryEdit("withdraw", (await galleryRead()).item.updated_at, {});
    assert.deepEqual(
      checked(await galleryQuery(), "Hide withdrawn Gallery"),
      [],
    );
    console.log(
      "Hosted audience restore, canonical evidence, approved location and identifier, and Gallery revision visibility passed.",
    );

    const sharedBucket = "eng-bz-shared-documents";
    const sharedPath = `${run}/synthetic.pdf`;
    const pdf = Buffer.from(
      "%PDF-1.4\n% Synthetic upload for hosted Storage verification\n%%EOF\n",
    );
    const pdfHash = createHash("sha256").update(pdf).digest("hex");
    const shareMedia = randomUUID();
    const document = randomUUID();
    const grants = Array.from({ length: 3 }, () =>
      createHash("sha256").update(randomBytes(32)).digest("hex"),
    );

    created.mediaAssetIds.push(shareMedia);
    created.documentIds.push(document);

    checked(
      await owner.client.storage.from(sharedBucket).upload(sharedPath, pdf, {
        contentType: "application/pdf",
        cacheControl: "0",
      }),
      "upload synthetic restricted document",
    );
    created.storageObjects.push({ bucket: sharedBucket, path: sharedPath });

    runHostedSql(
      "record restricted share fixtures",
      `
    insert into app.media_asset (id, kind, status, bucket, object_path, mime_type, byte_size, checksum_sha256, visibility, approved_at, approved_by)
    values ('${shareMedia}', 'document', 'approved', '${sharedBucket}', '${sharedPath}', 'application/pdf', ${pdf.length}, '${pdfHash}', 'restricted', now(), '${account}');
    insert into app.document (id, media_asset_id, kind, title, visibility)
    values ('${document}', '${shareMedia}', 'fixture', 'Synthetic hosted document', 'restricted');
    insert into app.share_link (document_id, token_hash, expires_at, max_redemptions, revoked_at, created_by)
    values ('${document}', '${grants[0]}', now() + interval '1 hour', 1, null, '${account}'),
           ('${document}', '${grants[1]}', now() - interval '1 hour', 1, null, '${account}'),
           ('${document}', '${grants[2]}', now() + interval '1 hour', 1, now(), '${account}');
    `,
    );

    for (const reader of [anonymous, unrelated.client]) {
      assert.ok(
        (await reader.storage.from(sharedBucket).download(sharedPath)).error,
        "restricted bytes denied",
      );
      assert.ok(
        (
          await reader.storage
            .from(sharedBucket)
            .createSignedUrl(sharedPath, 60)
        ).error,
        "restricted signing denied",
      );
    }

    const redeem = (index, expectedError) =>
      runHostedSql(
        `redeem share link ${index}`,
        `
      begin;
      set local role service_role;
      select document_id from app.redeem_share_link('${grants[index]}');
      commit;
      `,
        { expectedError },
      );

    const [redeemOk] = redeem(0);
    assert.equal(redeemOk.document_id, document);
    redeem(0, /redemption limit reached/);
    redeem(1, /has expired/);
    redeem(2, /has been revoked/);

    const signed = checked(
      await service.storage.from(sharedBucket).createSignedUrl(sharedPath, 4),
      "scoped server signs restricted object",
    );
    const signedUrl = new URL(signed.signedUrl);
    assert.equal(signedUrl.origin, EXPECTED_ORIGIN);
    const download = await fetch(signedUrl, {
      redirect: "error",
      cache: "no-store",
    });
    assert.ok(download.ok, "active signed URL returns restricted document");
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), pdf);

    await new Promise((resolve) => setTimeout(resolve, 6_000));
    const expired = await fetch(signedUrl, {
      redirect: "error",
      cache: "no-store",
    });
    assert.ok(
      !expired.ok,
      `expired signed URL must be denied by hosted gateway (got ${expired.status})`,
    );

    console.log(
      `Restricted document, expiry, revocation, redemption limit, and 4s signed-URL expiry (${expired.status}) passed.`,
    );

    const vaultKey = process.env.ENG_BZ_VAULT_PROCESSING_KEY;
    assert.ok(
      vaultKey && /^[a-f0-9]{64}$/.test(vaultKey),
      "Use the isolated sealed Vault configuration",
    );
    const identity = { user: owner.id, session: ownerClaims.session_id };
    const sourceId = randomUUID();
    const renditionId = randomUUID();
    created.mediaAssetIds.push(renditionId, sourceId);
    const originals = "eng-bz-originals";
    const sourcePath = `${owner.id}/${sourceId}.pdf`;
    const renditionPath = `${owner.id}/${renditionId}.pdf`;
    const prepared = Buffer.from(
      "%PDF-1.7\n% Fictional prepared rendition\n%%EOF\n",
    );
    const preparedHash = createHash("sha256").update(prepared).digest("hex");
    const uploadPdf = async (bucket, path, bytes) => {
      checked(
        await owner.client.storage.from(bucket).upload(path, bytes, {
          contentType: "application/pdf",
          cacheControl: "0",
        }),
        "store hosted synthetic PDF",
      );
      created.storageObjects.push({ bucket, path });
      return checked(
        await owner.client.storage.from(bucket).info(path),
        "hosted PDF Storage identity",
      );
    };
    const cvInput = {
      p_action: "create",
      p_id: "00000000-0000-0000-0000-000000000000",
      p_expected: "1970-01-01T00:00:00Z",
      p_values: {
        name: "Synthetic hosted CV",
        target: "Synthetic target",
        locale: "tr",
        template: "ats",
        config: { summary: "Sentetik özet", recordIds: [] },
      },
    };
    assert.equal(
      (await unrelated.client.rpc("cv_change_profile", cvInput)).error?.code,
      "42501",
    );
    const cvProfile = checked(
      await owner.client.rpc("cv_change_profile", cvInput),
      "Create hosted CV",
    );
    assert.match(cvProfile, /^[a-f0-9-]{36}$/);
    const cvDetail = checked(
      await owner.client.rpc("cv_profile_detail", { p_id: cvProfile }),
      "Read hosted CV",
    );
    const cvVersion = checked(
      await owner.client.rpc("cv_approve", {
        p_id: cvProfile,
        p_expected: cvDetail.profile.updated_at,
      }),
      "Approve hosted CV",
    );
    const cvAsset = randomUUID();
    const cvBucket = "eng-bz-private-exports";
    const cvPath = `${owner.id}/${cvAsset}.pdf`;
    created.mediaAssetIds.push(cvAsset);
    const cvObject = await uploadPdf(cvBucket, cvPath, prepared);
    const cvArgs = { p_profile: cvProfile, p_revision: cvVersion };
    const cvProof = attestCvExport(vaultKey, identity, {
      ...cvArgs,
      p_asset: cvAsset,
      p_object: cvObject.id,
      p_version: cvObject.version,
      p_sha256: preparedHash,
      p_bytes: prepared.length,
    });
    const forged = await owner.client.rpc("cv_register_export", {
      ...cvProof,
      p_proof: "0".repeat(64),
    });
    assert.equal(forged.error?.code, "42501");
    checked(
      await owner.client.rpc("cv_register_export", cvProof),
      "Verify hosted CV export attestation",
    );
    const exportRef = checked(
      await owner.client.rpc("cv_private_export", cvArgs),
      "Read hosted private export proof",
    );
    assert.equal(exportRef.sha256, preparedHash);
    assert.equal(exportRef.path, cvPath);
    assert.ok((await anonymous.storage.from(cvBucket).download(cvPath)).error);
    assert.equal(
      (await unrelated.client.rpc("cv_private_export", cvArgs)).data,
      null,
    );
    const cvVerify = {
      p_hash: createHash("sha256").update(randomBytes(32)).digest("hex"),
      p_checksum: preparedHash,
    };
    assert.equal(
      checked(
        await anonymous.rpc("cv_verify_pdf", cvVerify),
        "CV verification before opt-in",
      ),
      false,
    );
    checked(
      await owner.client.rpc("cv_change_verification", {
        p_asset: cvAsset,
        p_hash: cvVerify.p_hash,
      }),
      "Enable hosted verification",
    );
    assert.equal(
      checked(
        await anonymous.rpc("cv_verify_pdf", cvVerify),
        "Verify hosted CV checksum",
      ),
      true,
    );
    checked(
      await owner.client.rpc("cv_change_verification", { p_asset: cvAsset }),
      "Disable hosted verification",
    );
    assert.equal(
      checked(
        await anonymous.rpc("cv_verify_pdf", cvVerify),
        "Hosted CV code revocation",
      ),
      false,
    );
    const cvShareHash = createHash("sha256")
      .update(randomBytes(32))
      .digest("hex");
    const cvGrantHash = createHash("sha256")
      .update(randomBytes(32))
      .digest("hex");
    const cvShare = checked(
      await owner.client.rpc("admin_create_share", {
        p_asset: cvAsset,
        p_hash: cvShareHash,
        p_expires: new Date(Date.now() + 3600000).toISOString(),
        p_access: "download",
      }),
      "Create hosted restricted CV link",
    );
    const cvDocument = checked(
      await anonymous.rpc("redeem_vault_share", {
        p_hash: cvShareHash,
        p_grant_hash: cvGrantHash,
        p_access: "download",
      }),
      "Redeem hosted restricted CV link",
    );
    assert.deepEqual(cvDocument, {
      bucket: cvBucket,
      path: cvPath,
      mime: "application/pdf",
      bytes: prepared.length,
      checksum: preparedHash,
    });
    const cvGrant = { p_hash: cvGrantHash, p_bucket: cvBucket, p_path: cvPath };
    assert.equal(
      checked(
        await anonymous.rpc("check_vault_share_grant", cvGrant),
        "Validate scoped CV grant",
      ),
      true,
    );
    const deliveredCv = checked(
      await service.storage.from(cvBucket).download(cvPath),
      "Read the authorized hosted CV bytes after the scoped grant check",
    );
    assert.deepEqual(Buffer.from(await deliveredCv.arrayBuffer()), prepared);
    checked(
      await owner.client.rpc("admin_revoke_share", { p_link: cvShare }),
      "Revoke hosted CV link",
    );
    assert.equal(
      checked(
        await anonymous.rpc("check_vault_share_grant", cvGrant),
        "Deny revoked hosted CV grant",
      ),
      false,
    );
    console.log(
      "Hosted CV snapshot, attested private bytes, scoped grants, verification and revocation passed.",
    );
    const sourceObject = await uploadPdf(originals, sourcePath, pdf);
    checked(
      await owner.client.rpc(
        "admin_vault_finalize_attested",
        attestVaultUpload(vaultKey, identity, sourceObject, {
          p_id: sourceId,
          p_kind: "document",
          p_bucket: originals,
          p_object_path: sourcePath,
          p_mime_type: "application/pdf",
          p_byte_size: pdf.length,
          p_checksum_sha256: pdfHash,
          p_original_filename: "synthetic-source.pdf",
        }),
      ),
      "verify hosted upload signature",
    );
    const approve = async (asset) => {
      const details = checked(
        await owner.client.rpc("admin_vault_details", { p_id: asset }),
        "hosted Vault details",
      );
      checked(
        await owner.client.rpc("admin_vault_review", {
          p_id: asset,
          p_decision: "approve",
          p_expected_updated_at: details.asset.updatedAt,
        }),
        "approve hosted synthetic Vault asset",
      );
    };
    await approve(sourceId);
    const renditionObject = await uploadPdf(
      sharedBucket,
      renditionPath,
      prepared,
    );
    checked(
      await owner.client.rpc(
        "admin_vault_register_document_rendition",
        attestVaultDocumentRendition(vaultKey, identity, {
          p_id: renditionId,
          p_source: sourceId,
          p_source_object: sourceObject.id,
          p_source_version: sourceObject.version,
          p_preset: "pdf-prepared-v1",
          p_object: renditionObject.id,
          p_version: renditionObject.version,
          p_sha256: preparedHash,
          p_bytes: prepared.length,
          p_filename: "synthetic-prepared.pdf",
        }),
      ),
      "verify hosted document rendition signature",
    );
    await approve(renditionId);
    const shareHash = randomBytes(32).toString("hex");
    const share = checked(
      await owner.client.rpc("admin_create_share", {
        p_asset: renditionId,
        p_hash: shareHash,
        p_expires: new Date(Date.now() + 300000).toISOString(),
        p_max: 1,
        p_access: "download",
      }),
      "create hosted managed PDF share",
    );
    const [documentRow] = runHostedSql(
      "identify created synthetic PDF document",
      `select id from app.document where media_asset_id='${renditionId}'`,
      { readOnly: true },
    );
    created.documentIds.push(documentRow.id);
    const grant = randomBytes(32).toString("base64url");
    const redemption = {
      p_hash: shareHash,
      p_grant_hash: createHash("sha256").update(grant).digest("hex"),
      p_access: "download",
    };
    assert.equal(
      checked(
        await anonymous.rpc("redeem_vault_share", {
          ...redemption,
          p_access: "view",
        }),
        "hosted PDF scope denial",
      ),
      null,
    );
    checked(
      await anonymous.rpc("redeem_vault_share", redemption),
      "hosted grant redemption",
    );
    const scoped = createClient(EXPECTED_ORIGIN, anonKey, {
      global: { headers: { "X-Eng-BZ-Media-Grant": grant } },
      auth: { persistSession: false, autoRefreshToken: false },
    }).storage.from(sharedBucket);
    const grantCheck = (path) =>
      anonymous.rpc("check_vault_share_grant", {
        p_hash: redemption.p_grant_hash,
        p_bucket: sharedBucket,
        p_path: path,
      });
    assert.equal(
      checked(await grantCheck(renditionPath), "check live hosted grant"),
      true,
    );
    assert.equal(
      checked(await grantCheck(sourcePath), "deny grant for other path"),
      false,
    );
    const direct = await scoped.download(renditionPath);
    const delivered = checked(
      direct.error
        ? await service.storage.from(sharedBucket).download(renditionPath)
        : direct,
      "hosted scoped PDF delivery",
    );
    assert.deepEqual(Buffer.from(await delivered.arrayBuffer()), prepared);
    assert.ok((await scoped.createSignedUrl(renditionPath, 30)).error);
    assert.ok(
      (await anonymous.storage.from(originals).download(sourcePath)).error,
    );
    checked(
      await owner.client.rpc("admin_revoke_share", { p_link: share }),
      "revoke hosted grant",
    );
    assert.equal(
      checked(await grantCheck(renditionPath), "revoke held grant immediately"),
      false,
    );
    assert.ok((await scoped.download(renditionPath)).error);
    console.log(
      "Hosted HMAC upload and PDF rendition attestation, scoped Storage grant, original denial and revocation passed.",
    );

    const publicCvAsset = randomUUID();
    const publicCvPath = `${owner.id}/${publicCvAsset}.pdf`;
    created.mediaAssetIds.unshift(publicCvAsset);
    const publicCvObject = await uploadPdf(sharedBucket, publicCvPath, pdf);
    checked(
      await owner.client.rpc(
        "admin_vault_register_document_rendition",
        attestVaultDocumentRendition(vaultKey, identity, {
          p_id: publicCvAsset,
          p_source: sourceId,
          p_source_object: sourceObject.id,
          p_source_version: sourceObject.version,
          p_preset: "pdf-unchanged-v1",
          p_object: publicCvObject.id,
          p_version: publicCvObject.version,
          p_sha256: pdfHash,
          p_bytes: pdf.length,
          p_filename: "synthetic-public-portfolio.pdf",
        }),
      ),
      "Register a separate public CV fixture",
    );
    await approve(publicCvAsset);
    const publicCvDetails = checked(
      await owner.client.rpc("admin_vault_details", {
        p_id: publicCvAsset,
      }),
      "Read approved CV rendition",
    );
    checked(
      await owner.client.rpc("admin_authorize_pdf_attachment", {
        p_id: publicCvAsset,
        p_expected: publicCvDetails.asset.updatedAt,
      }),
      "Authorize the public rendition for attachment",
    );
    const [publicDocument] = runHostedSql(
      "Identify the synthetic public document",
      `select id from app.document where media_asset_id='${publicCvAsset}'`,
      { readOnly: true },
    );
    created.documentIds.push(publicDocument.id);
    assert.ok(
      (await anonymous.storage.from(sharedBucket).download(publicCvPath)).error,
    );
    const bio = randomUUID();
    created.itemIds.push(bio);
    const editorial = (p_action, p_expected, p_data = {}) =>
      owner.client.rpc("admin_edit_record", {
        p_action,
        p_id: bio,
        p_expected,
        p_data,
      });
    checked(
      await editorial("create", "1970-01-01T00:00:00Z", {
        id: bio,
        kind: "profile",
        slug: `synthetic-portfolio-${bio}`,
      }),
      "Create canonical hosted profile",
    );
    const readBio = async () =>
      checked(
        await owner.client.rpc("admin_record", { p_id: bio }),
        "Read hosted profile revision",
      );
    checked(
      await editorial("save", (await readBio()).item.updated_at, {
        metadata: {
          visibility: "public_view_only",
          sort: 0,
          featured: false,
          fields: { email: "portfolio-hosted@example.invalid" },
          attachments: [{ id: publicCvAsset, access: "public_download" }],
        },
        translations: Object.fromEntries(
          ["en", "ar", "tr"].map((locale) => [
            locale,
            {
              title: `Synthetic profile ${locale}`,
              summary: "Synthetic rendition fixture",
              body: { blocks: [] },
            },
          ]),
        ),
      }),
      "Save reviewed-source CV fixture",
    );
    for (const locale of ["en", "ar", "tr"]) {
      const current = await readBio();
      checked(
        await editorial("review", current.item.updated_at, {
          revision: current.revision,
          locale,
        }),
        "Review hosted profile translation",
      );
    }
    const reviewedBio = await readBio();
    checked(
      await editorial("publish", reviewedBio.item.updated_at, {
        revision: reviewedBio.revision,
      }),
      "Publish exact hosted CV attachment",
    );
    await exerciseHostedCard({
      owner: owner.client,
      anonymous,
      profile: bio,
      sql: runHostedSql,
      checked,
    });
    const { id: publicAttachment } = checked(
      await anonymous
        .from("public_content_attachments")
        .select("id")
        .eq("content_item_id", bio)
        .single(),
      "Read live hosted attachment",
    );
    const portfolioCv = (audience) =>
      anonymous.rpc("portfolio_audience_cv", {
        p_audience: audience,
        p_locale: "tr",
      });
    assert.equal(
      checked(await portfolioCv("professional"), "No implicit CV exposure"),
      null,
    );
    const liveProfessional = checked(
      await owner.client.rpc("portfolio_audience_state", {
        p_audience: "professional",
        p_locale: "tr",
      }),
      "Read live professional revision",
    );
    checked(
      await owner.client.rpc("portfolio_publish", {
        p_audience: "professional",
        p_expected: liveProfessional.revision,
        p_records: [bio],
        p_featured: [],
        p_cv_attachment: publicAttachment,
        p_cv_access: "public_download",
      }),
      "Select the exact approved hosted CV for one audience",
    );
    assert.equal(
      checked(
        await portfolioCv("professional"),
        "Read authorized professional CV",
      ),
      publicAttachment,
    );
    assert.equal(
      checked(await portfolioCv("academic"), "Keep academic CV isolated"),
      null,
    );
    const publicBytes = checked(
      await anonymous.storage.from(sharedBucket).download(publicCvPath),
      "Deliver authorized hosted CV bytes",
    );
    assert.deepEqual(Buffer.from(await publicBytes.arrayBuffer()), pdf);
    assert.ok(
      (await anonymous.storage.from(originals).download(sourcePath)).error,
    );
    checked(
      await editorial("withdraw", (await readBio()).item.updated_at),
      "Withdraw source of hosted CV attachment",
    );
    assert.equal(
      checked(await portfolioCv("professional"), "Withdraw hosted audience CV"),
      null,
    );
    assert.deepEqual(
      checked(
        await anonymous.rpc("approved_attachment_path", {
          p_id: publicAttachment,
        }),
        "Block withdrawn attachment lookup",
      ),
      [],
    );
    console.log(
      "Hosted approved CV selection, exact bytes, audience isolation, private original and withdrawal passed.",
    );

    await exerciseAdminData({
      owner: owner.client,
      unrelated: unrelated.client,
      anonymous,
      created,
      run,
      checked,
    });
    await exerciseAdminPortrait({
      owner: owner.client,
      anonymous,
      created,
      checked,
      original,
      derivative,
      path: derivativePath,
    });
    // 10. Security Advisor check while synthetic Auth users are present
    const { session } = checked(
      await owner.client.auth.getSession(),
      "current hosted owner session",
    );
    const stale = createClient(EXPECTED_ORIGIN, anonKey, {
      accessToken: async () => session.access_token,
    });
    assert.equal(
      checked(
        await stale.rpc("owner_security_context"),
        "live hosted AAL2 RPC",
      ),
      "aal2",
    );
    checked(
      await owner.client.auth.signOut({ scope: "local" }),
      "revoke hosted current synthetic session",
    );
    assert.equal(
      checked(
        await stale.rpc("owner_security_context"),
        "hosted revoked session denied",
      ),
      "denied",
    );
    assert.deepEqual(
      checked(
        await stale.rpc("owner_security_activity"),
        "hosted revoked activity denied",
      ),
      [],
    );
    console.log(
      "Hosted session revocation immediately denied privileged RPC access from the old token.",
    );

    const secIssuesDuringRun = runSupabaseCli([
      "issues",
      `--remote=${EXPECTED_PROJECT_REF}`,
      "--type",
      "security",
      "--output-format",
      "json",
    ]);
    const duringList = secIssuesDuringRun.issues ?? [];
    const unexpectedDuring = duringList.filter(
      (issue) => issue.id !== "auth_leaked_password_protection",
    );
    assert.equal(
      unexpectedDuring.length,
      0,
      `Unexpected Security Advisor issues: ${JSON.stringify(unexpectedDuring)}`,
    );
    if (duringList.some((i) => i.id === "auth_leaked_password_protection")) {
      console.log(
        "Hosted Security Advisor (active-users state): 0 DB/RLS/function/storage issues; 1 Free-plan Auth warning (auth_leaked_password_protection).",
      );
    } else {
      console.log("Hosted Security Advisor (active-users state): 0 issues.");
    }
  }
} catch (error) {
  exitCode = 1;
  console.error(redactSecrets(error.stack ?? error.message));
} finally {
  // 11. Precise FK-ordered cleanup of synthetic resources only
  try {
    if (catalogVerified) {
      if (service && created.storageObjects.length > 0) {
        for (const { bucket, path } of created.storageObjects) {
          await service.storage.from(bucket).remove([path]);
        }
      }

      const cleanupStatements = [];
      if (created.ownerAccountId) {
        const actor = created.ownerAccountId;
        cleanupStatements.push(
          `delete from app.portfolio_audience_live where revision_id in (
            select id from app.portfolio_audience_revision where created_by='${actor}');`,
          `delete from app.portfolio_audience_revision where created_by='${actor}';`,
          `delete from app.share_link where document_id in (
            select d.id from app.document d join app.media_asset a on a.id=d.media_asset_id
            where a.created_by='${actor}' and a.kind='cv_export');`,
          `delete from app.document where media_asset_id in (
            select id from app.media_asset where created_by='${actor}' and kind='cv_export');`,
          `delete from app.cv_export where cv_profile_id in (select id from app.cv_profile where created_by='${actor}');`,
          `delete from app.cv_version where approved_by='${actor}';`,
          `delete from app.cv_profile where created_by='${actor}';`,
        );
      }

      if (created.documentIds.length > 0) {
        const docList = created.documentIds.map((id) => `'${id}'`).join(", ");
        cleanupStatements.push(
          `delete from app.share_link where document_id in (${docList});`,
          `delete from app.document where id in (${docList});`,
        );
      }

      if (created.portraitRevisionIds.length > 0) {
        const prList = created.portraitRevisionIds
          .map((id) => `'${id}'`)
          .join(", ");
        cleanupStatements.push(
          `delete from app.portrait_revision where id in (${prList});`,
        );
      }

      if (created.itemIds.length > 0) {
        const itemList = created.itemIds.map((id) => `'${id}'`).join(", ");
        // Remove immutable content_version snapshots before content_item cascades translations/reviews.
        cleanupStatements.push(
          `delete from app.content_publication where content_item_id in (${itemList});`,
          `delete from app.content_version where content_item_id in (${itemList});`,
          `delete from app.content_item where id in (${itemList});`,
        );
      }

      if (created.mediaAssetIds.length > 0) {
        const mediaList = created.mediaAssetIds
          .map((id) => `'${id}'`)
          .join(", ");
        cleanupStatements.push(
          `delete from app.media_asset where id in (${mediaList});`,
        );
      }

      if (created.appearanceRevisionIds.length > 0) {
        const revList = created.appearanceRevisionIds
          .map((id) => `'${id}'`)
          .reverse()
          .join(", ");
        cleanupStatements.push(
          `update app.appearance_revision set status = 'published' where id = '${APPEARANCE_BASELINE_ID}';`,
          `update app.appearance_publication set revision_id = '${APPEARANCE_BASELINE_ID}', published_by = null where id = 1;`,
          `delete from app.appearance_revision where id in (${revList}) and id <> '${APPEARANCE_BASELINE_ID}';`,
        );
      }

      if (created.seoRevisionIds.length > 0) {
        const revList = created.seoRevisionIds
          .map((id) => `'${id}'`)
          .reverse()
          .join(", ");
        cleanupStatements.push(
          `update app.seo_revision set status = 'published' where id = '${SEO_BASELINE_ID}';`,
          `update app.seo_publication set revision_id = '${SEO_BASELINE_ID}', published_by = null where id = 1;`,
          `delete from app.seo_revision where id in (${revList}) and id <> '${SEO_BASELINE_ID}';`,
        );
      }

      if (created.ownerAccountId) {
        cleanupStatements.push(
          `update app.site_setting set updated_by = null where updated_by = '${created.ownerAccountId}';`,
          `delete from app.audit_event where actor_account_id = '${created.ownerAccountId}';`,
          `delete from app.owner_account where id = '${created.ownerAccountId}';`,
        );
      }

      if (cleanupStatements.length > 0) {
        runHostedSql(
          "cleanup synthetic database rows",
          cleanupStatements.join("\n"),
        );
      }

      if (service) {
        for (const uid of created.authUserIds) {
          await service.auth.admin.deleteUser(uid);
        }
      }

      const [postCleanup] = runHostedSql(
        "verify synthetic cleanup",
        `
      select json_build_object(
        'authUsers', (select count(*) from auth.users),
        'ownerAccounts', (select count(*) from app.owner_account),
        'contentItems', (select count(*) from app.content_item),
        'mediaAssets', (select count(*) from app.media_asset),
        'portraitRevisions', (select count(*) from app.portrait_revision),
        'documents', (select count(*) from app.document),
        'shareLinks', (select count(*) from app.share_link),
        'cvProfiles', (select count(*) from app.cv_profile),
        'cvVersions', (select count(*) from app.cv_version),
        'cvExports', (select count(*) from app.cv_export),
        'auditEvents', (select count(*) from app.audit_event),
        'appearanceRevisions', (select count(*) from app.appearance_revision),
        'seoRevisions', (select count(*) from app.seo_revision),
        'storageObjects', (select count(*) from storage.objects where bucket_id like 'eng-bz-%')
      ) as counts;
      `,
        { readOnly: true },
      );
      const counts = postCleanup.counts;
      assert.equal(counts.authUsers, 0);
      assert.equal(counts.ownerAccounts, 0);
      assert.equal(counts.contentItems, 0);
      assert.equal(counts.mediaAssets, 0);
      assert.equal(counts.portraitRevisions, 0);
      assert.equal(counts.documents, 0);
      assert.equal(counts.shareLinks, 0);
      assert.equal(counts.cvProfiles, 0);
      assert.equal(counts.cvVersions, 0);
      assert.equal(counts.cvExports, 0);
      assert.equal(counts.auditEvents, 0);
      assert.equal(counts.appearanceRevisions, 1);
      assert.equal(counts.seoRevisions, 1);
      assert.equal(counts.storageObjects, 0);
      console.log("Synthetic hosted test cleanup verified clean.");

      // Re-run Security, Health, and Performance Advisors in clean state
      const postSec = runSupabaseCli([
        "issues",
        `--remote=${EXPECTED_PROJECT_REF}`,
        "--type",
        "security",
        "--output-format",
        "json",
      ]);
      assert.equal(
        (postSec.issues ?? []).length,
        0,
        `Clean-state Security Advisor reported issues: ${JSON.stringify(postSec.issues ?? [])}`,
      );
      const postHealth = runSupabaseCli([
        "issues",
        `--remote=${EXPECTED_PROJECT_REF}`,
        "--type",
        "health",
        "--output-format",
        "json",
      ]);
      assert.equal(
        (postHealth.issues ?? []).length,
        0,
        `Health Advisor reported issues: ${JSON.stringify(postHealth.issues ?? [])}`,
      );
      const postPerf = runSupabaseCli([
        "issues",
        `--remote=${EXPECTED_PROJECT_REF}`,
        "--type",
        "performance",
        "--output-format",
        "json",
      ]);
      const perfWarnings = (postPerf.issues ?? []).filter(
        (i) => i.severity !== "info",
      );
      console.log(
        `Clean-state Advisors: Security=0, Health=0, Performance warnings=${perfWarnings.length} (${perfWarnings.map((w) => w.id).join(", ") || "none"}).`,
      );
    }
  } catch (cleanupError) {
    exitCode = 1;
    console.error("Cleanup error:", redactSecrets(cleanupError.message));
  } finally {
    rmSync(sqlScratchDir, { recursive: true, force: true });
  }
}

process.exitCode = exitCode;

import sharp from "sharp";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { text } from "node:stream/consumers";
import { deflateSync } from "node:zlib";
import { createClient } from "@supabase/supabase-js";
import { postgresClaims, reachSyntheticAal2 } from "./synthetic-totp.mjs";
import {
  attestVaultDocumentRendition,
  attestVaultUpload,
} from "../src/lib/vault/attestation.ts";
import { provisionSyntheticVaultKey } from "./vault-attestation-fixture.mjs";
import {
  exerciseAdminData,
  exerciseAdminPortrait,
} from "./admin-data-exercise.mjs";

const status = JSON.parse(await text(process.stdin));
assert.ok(!status.linked_project, "The local stack must remain unlinked");
assert.equal(status.runtime, "native", "Use the isolated native stack");

function loopbackUrl(value, protocol) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("An isolated Supabase loopback URL is required");
  }
  assert.ok(
    url.protocol === protocol && url.hostname === "127.0.0.1" && url.port,
    "An isolated Supabase loopback URL is required",
  );
  return url;
}
const env = status.env;
const origin = loopbackUrl(env.API_URL, "http:");
const database = loopbackUrl(env.DB_URL, "postgresql:");
assert.ok(
  origin.href === origin.origin + "/" &&
    database.username === "postgres" &&
    database.pathname === "/postgres",
  "The integration suite requires the default isolated services",
);

function resolvePsql() {
  const candidates = [];
  if (process.env.PSQL) candidates.push(process.env.PSQL);
  const cache = process.env.SUPABASE_HOME
    ? join(
        process.env.SUPABASE_HOME,
        "cache",
        "stack",
        "slim-services",
        "postgres",
      )
    : undefined;
  if (cache && existsSync(cache)) {
    const bundled = readdirSync(cache, { recursive: true }).find((entry) =>
      /(^|[\\/])bin[\\/]psql(\.exe)?$/.test(String(entry)),
    );
    if (bundled) candidates.push(join(cache, String(bundled)));
  }
  candidates.push("psql");
  for (const candidate of candidates) {
    try {
      execFileSync(candidate, ["--version"], { stdio: "ignore" });
      return candidate;
    } catch {
      // Try the next approved client.
    }
  }
  throw new Error(
    "A PostgreSQL client is required. Add psql to PATH or set PSQL.",
  );
}

const psql = resolvePsql();

function sql(label, statement, expectedError) {
  try {
    const output = execFileSync(
      psql,
      [
        "-XAtq",
        "-h",
        database.hostname,
        "-p",
        database.port,
        "-U",
        "postgres",
        "-d",
        "postgres",
        "-v",
        "ON_ERROR_STOP=1",
      ],
      {
        input: statement + "\n",
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
        env: {
          ...process.env,
          PGCONNECT_TIMEOUT: "5",
          PGPASSWORD: decodeURIComponent(database.password),
        },
      },
    ).trim();
    assert.equal(expectedError, undefined, label);
    return output;
  } catch (error) {
    const diagnostic = String(error.stderr ?? "");
    if (expectedError && expectedError.test(diagnostic)) return;
    const reason = diagnostic
      .split(/\r?\n/)
      .find((line) => line.startsWith("ERROR:"));
    throw new Error(
      reason ? `${label}: ${reason}` : `${label}: SQL assertion failed`,
    );
  }
}

function checked(result, label) {
  if (result.error)
    throw new Error(
      `${label}: ${result.error.code ?? result.error.statusCode ?? result.error.name}`,
    );
  return result.data;
}

const makeClient = (key) =>
  createClient(origin.origin, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
const anonKey = env.ANON_KEY ?? env.PUBLISHABLE_KEY;
const serviceKey = env.SERVICE_ROLE_KEY ?? env.SECRET_KEY;
assert.ok(
  anonKey && serviceKey,
  "The isolated stack must provide local API keys",
);
const anonymous = makeClient(anonKey);
const service = makeClient(serviceKey);
const migrations = readdirSync(
  new URL("../supabase/migrations/", import.meta.url),
)
  .filter((file) => file.endsWith(".sql"))
  .map((file) => file.split("_")[0])
  .sort();
assert.deepEqual(
  sql(
    "migration history",
    "select version from supabase_migrations.schema_migrations order by version;",
  ).split("\n"),
  migrations,
);
const catalog = JSON.parse(
  sql(
    "catalog",
    `
  select json_build_object(
    'version', current_setting('server_version'),
    'tables', (select count(*) from pg_tables where schemaname = 'app'),
    'rls', (select count(*) from pg_tables where schemaname = 'app' and rowsecurity),
    'foreignKeys', (select count(*) from pg_constraint where connamespace = 'app'::regnamespace and contype = 'f'),
    'invalidForeignKeys', (select count(*) from pg_constraint where connamespace = 'app'::regnamespace and contype = 'f' and not convalidated),
    'views', (select array_agg(relname order by relname) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'v' and reloptions @> array['security_invoker=true']),
    'buckets', (select count(*) from storage.buckets where id like 'eng-bz-%' and not public)
  );
`,
  ),
);
assert.equal(catalog.tables, 66);
assert.equal(catalog.rls, catalog.tables);
assert.ok(catalog.foreignKeys > 0);
assert.equal(catalog.invalidForeignKeys, 0);
assert.equal(catalog.buckets, 5);
assert.equal(catalog.views.length, 32);
assert.ok(catalog.views.includes("public_content_attachments"));
for (const view of catalog.views) {
  checked(await anonymous.from(view).select("*").limit(1), view);
}
console.log(
  `PostgreSQL ${catalog.version}. Applied ${migrations.length} migrations. Verified ${catalog.rls} RLS tables, ${catalog.foreignKeys} validated foreign keys, ${catalog.views.length} Data API views and ${catalog.buckets} private buckets.`,
);

const run = randomUUID();
const originalPublications = JSON.parse(
  sql(
    "native publication baseline",
    `
  select json_build_object(
    'appearance',(select to_jsonb(p) from app.appearance_publication p where id=1),
    'seo',(select to_jsonb(p) from app.seo_publication p where id=1)
  );`,
  ),
);
const testLogins = [];
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Disposal runs when the suite exits.
await using nativeFixtures = {
  async [Symbol.asyncDispose]() {
    if (!testLogins.length) return;
    const authIds = testLogins.map((id) => `'${id}'`).join(",");
    const paths = `'${run}',${authIds}`;
    const objects = JSON.parse(
      sql(
        "scoped native fixture objects",
        `
      select coalesce(json_agg(json_build_object('bucket',bucket_id,'path',name)),'[]'::json)
      from storage.objects where split_part(name,'/',1) in (${paths})
        and bucket_id in ('eng-bz-originals','eng-bz-portraits','eng-bz-public-media','eng-bz-shared-documents','eng-bz-private-exports');
    `,
      ),
    );
    for (const bucket of new Set(objects.map((entry) => entry.bucket))) {
      checked(
        await service.storage
          .from(bucket)
          .remove(
            objects
              .filter((entry) => entry.bucket === bucket)
              .map((entry) => entry.path),
          ),
        "remove exact native fixture objects",
      );
    }
    const restore = (kind) => {
      const {
        revision_id: id,
        published_by: actor,
        published_at: at,
      } = originalPublications[kind];
      assert.match(id, /^[0-9a-f-]{36}$/);
      if (actor) assert.match(actor, /^[0-9a-f-]{36}$/);
      if (at) assert.match(at, /^[\dT:.+Z-]+$/);
      return `update app.${kind}_revision set status='published' where id='${id}';
        update app.${kind}_publication set revision_id='${id}',published_by=${actor ? `'${actor}'` : "null"},
        published_at=${at ? `'${at}'` : "null"} where id=1;`;
    };
    sql(
      "remove exact native suite fixtures",
      `begin;
      create temp table fixture_accounts on commit drop as select id from app.owner_account
        where auth_user_id in (${authIds}) and display_name='Synthetic owner';
      create temp table fixture_items on commit drop as select id from app.content_item
        where slug in ('integration-${run}','integration-${run}-private','phase06-project-${run}','phase06-credential-${run}','synthetic-pdf-${run}');
      create temp table fixture_assets on commit drop as select id from app.media_asset
        where split_part(object_path,'/',1) in (${paths});
      ${restore("appearance")}
      ${restore("seo")}
      update app.site_setting set updated_by=null where updated_by in (select id from fixture_accounts);
      delete from app.audit_event where actor_account_id in (select id from fixture_accounts);
      delete from app.content_publication where content_item_id in (select id from fixture_items);
      delete from app.content_version where content_item_id in (select id from fixture_items);
      delete from app.content_item where id in (select id from fixture_items);
      delete from app.portrait_revision where created_by in (select id from fixture_accounts);
      delete from app.appearance_revision where created_by in (select id from fixture_accounts);
      delete from app.seo_revision where created_by in (select id from fixture_accounts);
      delete from app.share_link where document_id in (select id from app.document where media_asset_id in (select id from fixture_assets));
      delete from app.document where media_asset_id in (select id from fixture_assets);
      delete from app.media_asset where id in (select id from fixture_assets);
      delete from app.owner_account where id in (select id from fixture_accounts);
      delete from auth.users where id in (${authIds});
      commit;`,
    );
    assert.equal(
      sql(
        "verify exact native cleanup",
        `select
      (select count(*) from auth.users where id in (${authIds})) +
      (select count(*) from storage.objects where split_part(name,'/',1) in (${paths})) +
      (select count(*) from app.media_asset where split_part(object_path,'/',1) in (${paths}));`,
      ),
      "0",
    );
    console.log(
      "Native suite Auth, Vault metadata and Storage fixtures cleaned.",
    );
  },
};
async function createActor(name) {
  const email = `${name}-${run}@example.com`;
  const password = randomBytes(32).toString("base64url");
  const { user } = checked(
    await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    }),
    "create synthetic Auth user",
  );
  assert.match(user.id, /^[a-f0-9-]{36}$/);
  testLogins.push(user.id);
  const client = makeClient(anonKey);
  const session = checked(
    await client.auth.signInWithPassword({ email, password }),
    "Auth password sign-in",
  );
  const signedIn = checked(await client.auth.getUser(), "Auth current user");
  assert.equal(signedIn.user.id, user.id);
  assert.equal(session.user.id, user.id);
  assert.match(user.id, /^[a-f0-9-]{36}$/);
  return { id: user.id, client, email, password };
}

const owner = await createActor("owner");
const unrelated = await createActor("unrelated");
const item = randomUUID();
const privateItem = randomUUID();
const account = randomUUID();
const slug = `integration-${run}`;
let ownerClaims;
const asOwner = (label, statement, expectedError) =>
  sql(
    label,
    `
  begin;
  set local role authenticated;
  select set_config('request.jwt.claims', '${postgresClaims(ownerClaims)}', true);
  ${statement}
  commit;
`,
    expectedError,
  );

sql(
  "install synthetic allowlist and draft records",
  `
  insert into app.owner_account (id, auth_user_id, display_name)
  values ('${account}', '${owner.id}', 'Synthetic owner');
  insert into app.content_item (id, kind, slug, visibility)
  values ('${item}', 'project', '${slug}', 'public_view_only'),
         ('${privateItem}', 'article', '${slug}-private', 'private');
  insert into app.project (content_item_id, category) values ('${item}', 'web_platform');
`,
);
assert.ok((await anonymous.rpc("owner_security_context")).error);
for (const [client, state] of [
  [unrelated.client, "denied"],
  [owner.client, "aal1"],
]) {
  assert.equal(
    checked(await client.rpc("owner_security_context"), "owner context"),
    state,
  );
  assert.deepEqual(
    checked(
      await client.rpc("owner_security_activity"),
      "activity at low assurance",
    ),
    [],
  );
  assert.ok(
    (
      await client.storage
        .from("eng-bz-originals")
        .upload(`${run}/denied.pdf`, "fictional", {
          contentType: "application/pdf",
        })
    ).error,
  );
}
ownerClaims = checked(
  await owner.client.auth.getClaims(),
  "verify synthetic password-session claims",
).claims;
asOwner(
  "AAL1 cannot publish",
  `select app.publish_content_item('${item}', 1);`,
  /owner authorization required/i,
);
({ claims: ownerClaims } = await reachSyntheticAal2(owner.client, checked));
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
  assert.deepEqual(checked(await published(reader), "draft projection"), []);
  assert.ok(
    (await reader.schema("app").from("content_item").select("id")).error,
    "app is outside the Data API",
  );
  assert.ok(
    (
      await reader.rpc("publish_content_item", {
        p_item_id: item,
        p_revision: 1,
      })
    ).error,
    "publisher is outside the public RPC surface",
  );
}
for (const locale of ["en", "ar", "tr"]) {
  asOwner(
    "record and approve exact owner-manual locale",
    `
    with translated as (
      insert into app.content_translation (content_item_id, locale, revision, title, complete)
      values ('${item}', '${locale}', 1, 'Synthetic ${locale}', true) returning id
    )
    insert into app.translation_review (content_translation_id, revision, decision, reviewer_account_id)
    select id, 1, 'approved', '${account}' from translated;
  `,
  );
  if (locale !== "tr") {
    asOwner(
      "reject partial locale publication",
      `select app.publish_content_item('${item}', 1);`,
      /incomplete or unreviewed/,
    );
  }
}
asOwner(
  "publish three locales",
  `select app.publish_content_item('${item}', 1);`,
);
for (const reader of [anonymous, unrelated.client, owner.client]) {
  const rows = checked(await published(reader), "published translations");
  assert.deepEqual(
    rows.map(({ locale }) => locale),
    ["en", "ar", "tr"],
  );
  assert.ok(rows.every(({ locale, title }) => title === `Synthetic ${locale}`));
  assert.deepEqual(
    checked(await published(reader, privateItem), "private record"),
    [],
  );
}
asOwner(
  "withdraw published item",
  `select app.unpublish_content_item('${item}');`,
);
assert.deepEqual(checked(await published(anonymous), "withdrawn item"), []);
for (const [studio, create, publish, restore] of [
  [
    "appearance",
    "app.create_appearance_draft((select id from app.appearance_preset limit 1))",
    "publish_appearance_revision",
    "restore_default_appearance",
  ],
  [
    "seo",
    "app.create_seo_draft()",
    "publish_seo_revision",
    "restore_default_seo",
  ],
]) {
  const before = checked(
    await anonymous
      .from(`public_${studio}`)
      .select("revision_id,config")
      .single(),
    `${studio} baseline`,
  );
  const draft = asOwner(`${studio} draft`, `select ${create};`)
    .split("\n")
    .at(-1);
  assert.match(draft, /^[a-f0-9-]{36}$/);
  const draftView = checked(
    await unrelated.client
      .from(`public_${studio}`)
      .select("revision_id")
      .eq("revision_id", draft),
    `${studio} draft isolation`,
  );
  assert.deepEqual(draftView, []);
  asOwner(`publish ${studio}`, `select app.${publish}('${draft}');`);
  const live = checked(
    await anonymous.from(`public_${studio}`).select("revision_id").single(),
    `${studio} publication`,
  );
  assert.equal(live.revision_id, draft);
  asOwner(`restore ${studio}`, `select app.${restore}();`);
  const restored = checked(
    await anonymous.from(`public_${studio}`).select("config").single(),
    `${studio} restoration`,
  );
  assert.deepEqual(restored.config, before.config);
}
console.log(
  "Auth sign-in, Data API isolation, manual publication and withdrawal, and studio lifecycle passed.",
);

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
for (const [bucket, path] of [
  [privateBucket, originalPath],
  [publicBucket, derivativePath],
]) {
  checked(
    await owner.client.storage.from(bucket).upload(path, image, {
      contentType: "image/webp",
      cacheControl: "0",
    }),
    "owner uploads synthetic image",
  );
}
sql(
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
  select '${portrait}', coalesce(max(revision), 0) + 1, '${original}', '${derivative}', '${account}' from app.portrait_revision;
`,
);
for (const reader of [anonymous, unrelated.client]) {
  assert.ok(
    (await reader.storage.from(privateBucket).download(originalPath)).error,
    "private original denied",
  );
  assert.ok(
    (await reader.storage.from(publicBucket).download(derivativePath)).error,
    "draft portrait denied",
  );
}
asOwner(
  "publish derivative fixture",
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
    checked(await bucket.list(run), "listing returns no public object names"),
    [],
  );
  assert.ok(
    (await bucket.createSignedUrl(derivativePath, 60)).error,
    "visitor cannot sign derivative URLs",
  );
}
asOwner(
  "withdraw portrait fixture",
  `update app.portrait_revision set status = 'withdrawn', withdrawn_at = now() where id = '${portrait}';`,
);
assert.ok(
  (await anonymous.storage.from(publicBucket).download(derivativePath)).error,
  "withdrawn object denied",
);
checked(
  await owner.client.storage.from(privateBucket).download(originalPath),
  "owner can read private original",
);
console.log(
  "Storage upload, private originals, public derivative access, listing/signing denial and withdrawal passed.",
);

const sharedBucket = "eng-bz-shared-documents";
const sharedPath = `${run}/synthetic.pdf`;
const pdf = Buffer.from(
  "%PDF-1.4\n% Synthetic upload for Storage verification\n%%EOF\n",
);
const pdfHash = createHash("sha256").update(pdf).digest("hex");
const shareMedia = randomUUID();
const document = randomUUID();
const grants = Array.from({ length: 3 }, () =>
  createHash("sha256").update(randomBytes(32)).digest("hex"),
);
checked(
  await owner.client.storage.from(sharedBucket).upload(sharedPath, pdf, {
    contentType: "application/pdf",
    cacheControl: "0",
  }),
  "owner uploads synthetic restricted document",
);
sql(
  "record restricted share fixtures",
  `
  insert into app.media_asset (id, kind, status, bucket, object_path, mime_type, byte_size, checksum_sha256, visibility, approved_at, approved_by)
  values ('${shareMedia}', 'document', 'approved', '${sharedBucket}', '${sharedPath}', 'application/pdf', ${pdf.length}, '${pdfHash}', 'restricted', now(), '${account}');
  insert into app.document (id, media_asset_id, kind, title, visibility)
  values ('${document}', '${shareMedia}', 'fixture', 'Synthetic restricted document', 'restricted');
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
    (await reader.storage.from(sharedBucket).createSignedUrl(sharedPath, 60))
      .error,
    "restricted signing denied",
  );
}
const redeem = (index, expectedError) =>
  sql(
    "redeem restricted share",
    `
  set role service_role;
  select document_id from app.redeem_share_link('${grants[index]}');
`,
    expectedError,
  );
assert.equal(redeem(0), document);
redeem(0, /redemption limit reached/);
redeem(1, /has expired/);
redeem(2, /has been revoked/);
const signed = checked(
  await service.storage.from(sharedBucket).createSignedUrl(sharedPath, 3),
  "verified scoped server signs restricted object",
);
const signedUrl = new URL(signed.signedUrl);
assert.ok(
  signedUrl.origin === origin.origin,
  "Signed URL remains on the local gateway",
);
const download = await fetch(signedUrl, { redirect: "error" });
assert.ok(download.ok, "A current signed URL returns the test document");
assert.deepEqual(Buffer.from(await download.arrayBuffer()), pdf);
await new Promise((resolve) => setTimeout(resolve, 4_000));
const expired = await fetch(signedUrl, {
  redirect: "error",
  cache: "no-store",
});
assert.ok(!expired.ok, "An expired signed URL is denied by the local gateway");
console.log(
  "Restricted document, expiry, revocation, redemption limit and signed URL lifetime passed.",
);

const crcTable = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1)
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function crc32(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes)
    value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}
function png16() {
  const size = 16;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let row = 0; row < size; row += 1) {
    const start = row * (size * 4 + 1);
    raw[start] = 0;
    raw.fill(0x2a, start + 1, start + 1 + size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const vaultBucket = "eng-bz-originals";
const vaultAsset = randomUUID();
const vaultPath = `${owner.id}/${vaultAsset}.png`;
const vaultImage = png16();
const vaultChecksum = createHash("sha256").update(vaultImage).digest("hex");
using vaultKey = provisionSyntheticVaultKey((statement) =>
  sql("scoped synthetic Vault processing key", statement),
);
const vaultArgs = (overrides = {}) => ({
  p_id: vaultAsset,
  p_kind: "image",
  p_bucket: vaultBucket,
  p_object_path: vaultPath,
  p_mime_type: "image/png",
  p_byte_size: vaultImage.length,
  p_checksum_sha256: vaultChecksum,
  p_original_filename: "synthetic-vault.png",
  p_width: 16,
  p_height: 16,
  ...overrides,
});
const vaultIdentity = { user: owner.id, session: ownerClaims.session_id };
async function proofFor(args = vaultArgs()) {
  const object = checked(
    await owner.client.storage.from(vaultBucket).info(args.p_object_path),
    "verified Vault object identity",
  );
  return attestVaultUpload(vaultKey.value, vaultIdentity, object, args);
}
checked(
  await owner.client.storage.from(vaultBucket).upload(vaultPath, vaultImage, {
    contentType: "image/png",
    cacheControl: "0",
  }),
  "owner uploads synthetic vault original",
);
assert.ok(
  (await owner.client.rpc("admin_vault_create_asset", vaultArgs())).error,
);
const preRegistrationProof = await proofFor();
const pendingStorage = owner.client.storage.from(vaultBucket);
assert.ok(
  (
    await pendingStorage.update(vaultPath, vaultImage, {
      contentType: "image/png",
    })
  ).error,
);
await pendingStorage.remove([vaultPath]);
assert.equal(
  (await proofFor()).p_storage_version,
  preRegistrationProof.p_storage_version,
);

// Simulate an out-of-band provider replacement before registration, using
// only the synthetic object in this fixture.
checked(
  await service.storage.from(vaultBucket).remove([vaultPath]),
  "replace synthetic staged object",
);
checked(
  await pendingStorage.upload(vaultPath, vaultImage, {
    contentType: "image/png",
  }),
  "restore synthetic staged bytes",
);
const vaultProof = await proofFor();
assert.notEqual(
  vaultProof.p_storage_version,
  preRegistrationProof.p_storage_version,
);
assert.equal(
  (
    await owner.client.rpc(
      "admin_vault_finalize_attested",
      preRegistrationProof,
    )
  ).error?.code,
  "23505",
);
assert.equal(
  (
    await owner.client.rpc("admin_vault_finalize_attested", {
      ...vaultProof,
      p_checksum_sha256: "f".repeat(64),
    })
  ).error?.code,
  "42501",
);
for (const finalized of await Promise.all([
  owner.client.rpc("admin_vault_finalize_attested", vaultProof),
  owner.client.rpc("admin_vault_finalize_attested", vaultProof),
])) {
  assert.equal(checked(finalized, "concurrent Vault finalize"), vaultAsset);
}
const vaultList = checked(
  await owner.client.rpc("admin_vault_list", {
    p_query: "synthetic-vault",
    p_kind: "",
    p_status: "",
    p_validation: "",
    p_sort: "newest",
    p_offset: 0,
    p_limit: 20,
  }),
  "vault list",
);
assert.ok(
  vaultList.records.some((record) => record.id === vaultAsset),
  "vault list returns the finalized asset",
);
assert.ok(!JSON.stringify(vaultList).includes(vaultPath));
const vaultDelivery = checked(
  await owner.client.rpc("admin_vault_delivery", { p_id: vaultAsset }),
  "vault delivery",
);
assert.equal(vaultDelivery.bucket, vaultBucket);
assert.equal(vaultDelivery.path, vaultPath);
assert.equal(vaultDelivery.mimeType, "image/png");
const deliveredVault = checked(
  await owner.client.storage.from(vaultBucket).download(vaultPath),
  "vault delivery download",
);
assert.equal(deliveredVault.size, vaultImage.length);
const vaultDetails = checked(
  await owner.client.rpc("admin_vault_details", { p_id: vaultAsset }),
  "vault details",
);
assert.equal(vaultDetails.asset.filename, "synthetic-vault.png");
assert.equal(vaultDetails.asset.scanState, "unavailable");
const renamedVault = checked(
  await owner.client.rpc("admin_vault_rename", {
    p_id: vaultAsset,
    p_filename: "renamed-vault.png",
    p_expected_updated_at: vaultDetails.asset.updatedAt,
  }),
  "vault rename",
);
const approvedVault = checked(
  await owner.client.rpc("admin_vault_review", {
    p_id: vaultAsset,
    p_decision: "approve",
    p_expected_updated_at: renamedVault.updatedAt,
  }),
  "vault approve",
);
assert.equal(approvedVault.status, "approved");
const rejectedVault = checked(
  await owner.client.rpc("admin_vault_review", {
    p_id: vaultAsset,
    p_decision: "reject",
    p_expected_updated_at: approvedVault.updatedAt,
  }),
  "vault reject",
);
assert.equal(rejectedVault.status, "draft");
assert.equal(rejectedVault.validationState, "rejected");
const staleVault = await owner.client.rpc("admin_vault_review", {
  p_id: vaultAsset,
  p_decision: "approve",
  p_expected_updated_at: vaultDetails.asset.updatedAt,
});
assert.equal(staleVault.error?.code, "40001");
const mismatched = randomUUID();
const mismatchedPath = `${owner.id}/${mismatched}.png`;
checked(
  await owner.client.storage
    .from(vaultBucket)
    .upload(mismatchedPath, vaultImage, {
      contentType: "image/png",
      cacheControl: "0",
    }),
  "upload mismatched synthetic object",
);
const mismatchVault = await owner.client.rpc(
  "admin_vault_finalize_attested",
  await proofFor(
    vaultArgs({
      p_id: mismatched,
      p_object_path: mismatchedPath,
      p_byte_size: vaultImage.length + 1,
      p_checksum_sha256: "f".repeat(64),
    }),
  ),
);
assert.equal(mismatchVault.error?.code, "P0001");
checked(
  await service.storage.from(vaultBucket).remove([mismatchedPath]),
  "remove mismatched synthetic object",
);
for (const reader of [anonymous, unrelated.client]) {
  assert.ok(
    (await reader.storage.from(vaultBucket).download(vaultPath)).error,
    "vault original denied",
  );
  for (const rpc of [
    "admin_vault_list",
    "admin_vault_details",
    "admin_vault_delivery",
  ]) {
    const denied = await reader.rpc(
      rpc,
      rpc === "admin_vault_list"
        ? {
            p_query: "",
            p_kind: "",
            p_status: "",
            p_validation: "",
            p_sort: "newest",
            p_offset: 0,
            p_limit: 20,
          }
        : { p_id: vaultAsset },
    );
    assert.equal(denied.error?.code, "42501", `${rpc} denied`);
  }
}
assert.deepEqual(
  checked(
    await anonymous.from("public_media").select("id").eq("id", vaultAsset),
    "vault draft stays out of public media",
  ),
  [],
);
const unrelatedVault = await unrelated.client.rpc(
  "admin_vault_finalize_attested",
  vaultProof,
);
assert.equal(unrelatedVault.error?.code, "42501");
const aal1Vault = await (async () => {
  const { email, password } = owner;
  const client = makeClient(anonKey);
  checked(
    await client.auth.signInWithPassword({ email, password }),
    "vault AAL1 sign-in",
  );
  return client;
})();
const deniedVault = await aal1Vault.rpc(
  "admin_vault_finalize_attested",
  vaultProof,
);
assert.equal(deniedVault.error?.code, "42501");
checked(
  await aal1Vault.auth.signOut({ scope: "local" }),
  "vault AAL1 sign-out",
);
const escapeVault = await owner.client.rpc(
  "admin_vault_finalize_attested",
  attestVaultUpload(
    vaultKey.value,
    vaultIdentity,
    {
      id: vaultProof.p_storage_id,
      version: vaultProof.p_storage_version,
    },
    vaultArgs({ p_object_path: "../escape.png" }),
  ),
);
assert.equal(escapeVault.error?.code, "22023");
const usage = checked(
  await owner.client.rpc("admin_vault_usage"),
  "vault usage",
);
assert.ok(usage.files >= 1 && usage.bytes >= vaultImage.length);
const registeredVaultStorage = owner.client.storage.from(vaultBucket);
const attemptedReplacement = await registeredVaultStorage.update(
  vaultPath,
  vaultImage,
  { contentType: "image/png" },
);
assert.ok(attemptedReplacement.error, "Registered Vault objects are immutable");
await registeredVaultStorage.remove([vaultPath]);
const stillPresent = checked(
  await registeredVaultStorage.download(vaultPath),
  "Direct owner deletion leaves a registered Vault object intact",
);
assert.deepEqual(Buffer.from(await stillPresent.arrayBuffer()), vaultImage);
const lifecycleDetails = async () =>
  checked(
    await owner.client.rpc("admin_vault_details", { p_id: vaultAsset }),
    "synthetic lifecycle details",
  ).asset;
const changeLifecycle = async (action, confirmation) =>
  owner.client.rpc("admin_vault_lifecycle", {
    p_id: vaultAsset,
    p_expected: (await lifecycleDetails()).updatedAt,
    p_action: action,
    ...(confirmation ? { p_confirmation: confirmation } : {}),
  });
checked(await changeLifecycle("archive"), "archive synthetic Vault file");
assert.equal((await lifecycleDetails()).status, "archived");
checked(await changeLifecycle("restore"), "restore synthetic Vault file");
assert.equal((await lifecycleDetails()).status, "draft");
checked(await changeLifecycle("archive"), "archive before permanent deletion");
assert.equal((await changeLifecycle("stage_delete")).error?.code, "42501");
const deletingDependency = randomUUID();
sql(
  "create synthetic deletion dependency",
  `insert into app.document(id,media_asset_id,title,kind) values ('${deletingDependency}','${vaultAsset}','Synthetic dependency','image');`,
);
try {
  assert.deepEqual(
    checked(
      await owner.client.rpc("admin_vault_dependencies", { p_id: vaultAsset }),
      "inspect dependencies",
    ),
    { document: 1 },
  );
  assert.equal(
    (await changeLifecycle("stage_delete", "DELETE")).error?.code,
    "55000",
  );
} finally {
  sql(
    "remove synthetic deletion dependency",
    `delete from app.document where id='${deletingDependency}';`,
  );
}
checked(
  await changeLifecycle("stage_delete", "DELETE"),
  "stage synthetic Vault deletion",
);
assert.equal(
  (await changeLifecycle("finish_delete", "DELETE")).error?.code,
  "55000",
);
checked(
  await registeredVaultStorage.remove([vaultPath]),
  "remove the staged synthetic Vault object",
);
assert.ok((await registeredVaultStorage.download(vaultPath)).error);
const finishArgs = {
  p_id: vaultAsset,
  p_expected: (await lifecycleDetails()).updatedAt,
  p_action: "finish_delete",
  p_confirmation: "DELETE",
};
checked(
  await owner.client.rpc("admin_vault_lifecycle", finishArgs),
  "finish synthetic Vault deletion",
);
checked(
  await owner.client.rpc("admin_vault_lifecycle", finishArgs),
  "retry completed synthetic Vault deletion",
);
const orphanPath = `${owner.id}/${randomUUID()}.webp`;
const orphanStorage = owner.client.storage.from(publicBucket);
try {
  checked(
    await orphanStorage.upload(orphanPath, image, {
      contentType: "image/webp",
      cacheControl: "0",
    }),
    "synthetic orphan upload",
  );
  const orphan = JSON.parse(
    sql(
      "synthetic orphan identity",
      `select json_build_object('id',id,'version',version) from storage.objects where bucket_id='${publicBucket}' and name='${orphanPath}';`,
    ),
  );
  assert.match(orphan.id, /^[a-f0-9-]{36}$/);
  const changeOrphan = (action) =>
    owner.client.rpc("admin_vault_orphan_change", {
      p_id: orphan.id,
      p_action: action,
      p_confirmation: "DELETE",
    });
  assert.equal(
    (await changeOrphan("stage")).error?.code,
    "55000",
    "fresh unregistered uploads cannot be claimed",
  );
  await orphanStorage.remove([orphanPath]);
  checked(
    await orphanStorage.download(orphanPath),
    "an unclaimed orphan is immutable",
  );
  sql(
    "age the synthetic orphan",
    `begin;
     set local storage.allow_delete_query = 'true';
     with moved as (
       delete from storage.objects where id='${orphan.id}'
       returning id, bucket_id, name, owner, version, metadata, created_at
     )
     insert into storage.objects
       (id, bucket_id, name, owner, version, metadata, created_at, updated_at)
     select id, bucket_id, name, owner, version, metadata, created_at,
       now() - interval '30 minutes'
     from moved;
     commit;`,
  );
  const orphans = checked(
    await owner.client.rpc("admin_vault_orphans"),
    "orphan inventory",
  );
  assert.ok(orphans.some((entry) => entry.id === orphan.id && entry.eligible));
  checked(await changeOrphan("stage"), "claim the recorded orphan version");
  checked(
    await orphanStorage.remove([orphanPath]),
    "remove the claimed orphan",
  );
  assert.deepEqual(
    checked(
      await changeOrphan("stage"),
      "resume after interrupted orphan removal",
    ),
    { state: "bytes_removed" },
  );
  checked(await changeOrphan("finish"), "finish orphan reconciliation");
  assert.ok((await orphanStorage.download(orphanPath)).error);
} finally {
  await service.storage.from(publicBucket).remove([orphanPath]);
}
sql(
  "clean synthetic vault asset",
  `insert into app.audit_event (actor_account_id, action, entity_type, entity_id)
   select id, 'vault.delete', 'media_asset', '${vaultAsset}' from app.owner_account where auth_user_id = '${owner.id}';
   delete from app.media_asset where id = '${vaultAsset}';`,
);
console.log(
  "Vault attestation, concurrent finalize, stale object and checksum denial, live owner isolation, list/review/delivery, immutability and staged Storage deletion passed.",
);

// A separately prepared PDF rendition is attested against real Storage bytes,
// stays private until an explicit review and only then can be shared.
const documentSource = randomUUID();
const documentSourcePath = `${owner.id}/${documentSource}.pdf`;
const documentSourceHash = createHash("sha256").update(pdf).digest("hex");
{
  const bucket = owner.client.storage.from(vaultBucket);
  checked(
    await bucket.upload(documentSourcePath, pdf, {
      contentType: "application/pdf",
      cacheControl: "0",
    }),
    "owner uploads synthetic PDF source",
  );
  const documentArgs = {
    p_id: documentSource,
    p_kind: "document",
    p_bucket: vaultBucket,
    p_object_path: documentSourcePath,
    p_mime_type: "application/pdf",
    p_byte_size: pdf.length,
    p_checksum_sha256: documentSourceHash,
    p_original_filename: "synthetic-source.pdf",
    p_width: null,
    p_height: null,
  };
  const documentObject = checked(
    await bucket.info(documentSourcePath),
    "synthetic PDF source identity",
  );
  assert.equal(
    checked(
      await owner.client.rpc(
        "admin_vault_finalize_attested",
        attestVaultUpload(
          vaultKey.value,
          vaultIdentity,
          documentObject,
          documentArgs,
        ),
      ),
      "finalize synthetic PDF source",
    ),
    documentSource,
  );
}
const documentDetails = async (id = documentSource) =>
  checked(
    await owner.client.rpc("admin_vault_details", { p_id: id }),
    "synthetic PDF details",
  ).asset;
const approvedSource = checked(
  await owner.client.rpc("admin_vault_review", {
    p_id: documentSource,
    p_decision: "approve",
    p_expected_updated_at: (await documentDetails()).updatedAt,
  }),
  "approve synthetic PDF source",
);
assert.equal(approvedSource.status, "approved");

const renditionId = randomUUID();
const renditionPath = `${owner.id}/${renditionId}.pdf`;
const preparedPdf = Buffer.from(
  "%PDF-1.7\n% Synthetic prepared rendition\n%%EOF\n",
);
const renditionHash = createHash("sha256").update(preparedPdf).digest("hex");
const renditionBucket = owner.client.storage.from(sharedBucket);
try {
  checked(
    await renditionBucket.upload(renditionPath, preparedPdf, {
      contentType: "application/pdf",
      cacheControl: "0",
    }),
    "owner uploads synthetic PDF rendition",
  );
  const renditionObject = checked(
    await renditionBucket.info(renditionPath),
    "synthetic PDF rendition identity",
  );
  const renditionFields = {
    p_id: renditionId,
    p_source: documentSource,
    p_source_object: "",
    p_source_version: "",
    p_preset: "pdf-prepared-v1",
    p_object: renditionObject.id,
    p_version: renditionObject.version,
    p_sha256: renditionHash,
    p_bytes: preparedPdf.length,
    p_filename: "synthetic-prepared.pdf",
  };
  const sourceObject = checked(
    await owner.client.storage.from(vaultBucket).info(documentSourcePath),
    "synthetic PDF source object identity",
  );
  renditionFields.p_source_object = sourceObject.id;
  renditionFields.p_source_version = sourceObject.version;
  const renditionProof = attestVaultDocumentRendition(
    vaultKey.value,
    vaultIdentity,
    renditionFields,
  );
  const registerRendition = (args) =>
    owner.client.rpc("admin_vault_register_document_rendition", args);
  assert.equal(
    (await registerRendition({ ...renditionProof, p_proof: "0".repeat(64) }))
      .error?.code,
    "42501",
  );
  assert.equal(
    (
      await registerRendition(
        attestVaultDocumentRendition(vaultKey.value, vaultIdentity, {
          ...renditionFields,
          p_bytes: preparedPdf.length + 1,
        }),
      )
    ).error?.code,
    "23505",
  );
  assert.equal(
    checked(await registerRendition(renditionProof), "register PDF rendition"),
    renditionId,
  );
  assert.equal(
    checked(
      await registerRendition(renditionProof),
      "idempotent PDF rendition registration",
    ),
    renditionId,
  );
  const renditionDetails = await documentDetails(renditionId);
  assert.equal(renditionDetails.status, "draft");
  assert.equal(renditionDetails.visibility, "private");
  assert.equal(renditionDetails.derivativePreset, "pdf-prepared-v1");
  const documentSourceDetails = checked(
    await owner.client.rpc("admin_vault_document_source", {
      p_source: documentSource,
    }),
    "document source renditions",
  );
  assert.deepEqual(
    documentSourceDetails.renditions.map(({ id }) => id),
    [renditionId],
  );
  assert.equal(
    (
      await owner.client.rpc("admin_vault_review", {
        p_id: renditionId,
        p_decision: "approve",
        p_expected_updated_at: "2000-01-01T00:00:00Z",
      })
    ).error?.code,
    "40001",
  );
  checked(
    await owner.client.rpc("admin_vault_review", {
      p_id: renditionId,
      p_decision: "approve",
      p_expected_updated_at: renditionDetails.updatedAt,
    }),
    "approve PDF rendition",
  );
  const renditionDelivery = checked(
    await owner.client.rpc("admin_vault_delivery", { p_id: renditionId }),
    "PDF rendition delivery",
  );
  assert.equal(renditionDelivery.bucket, sharedBucket);
  assert.equal(renditionDelivery.mimeType, "application/pdf");
  const pdfShareHash = randomBytes(32).toString("hex");
  const mediaGrant = randomBytes(32).toString("base64url");
  const grantHash = createHash("sha256").update(mediaGrant).digest("hex");
  const shareId = checked(
    await owner.client.rpc("admin_create_share", {
      p_asset: renditionId,
      p_hash: pdfShareHash,
      p_expires: new Date(Date.now() + 3_600_000).toISOString(),
      p_max: 2,
      p_access: "download",
    }),
    "share approved PDF rendition",
  );
  assert.ok(
    checked(
      await owner.client.rpc("admin_asset_shares", { p_asset: renditionId }),
      "PDF rendition shares",
    ).some(({ id }) => id === shareId),
  );
  const redeemPdf = (access) =>
    anonymous.rpc("redeem_vault_share", {
      p_hash: pdfShareHash,
      p_grant_hash: grantHash,
      p_access: access,
    });
  assert.equal(checked(await redeemPdf("view"), "PDF view scope denied"), null);
  assert.equal(
    checked(await redeemPdf("download"), "redeem PDF scoped download").mime,
    "application/pdf",
  );
  const scoped = createClient(origin.origin, anonKey, {
    global: { headers: { "X-Eng-BZ-Media-Grant": mediaGrant } },
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(sharedBucket);
  checked(await scoped.download(renditionPath), "scoped PDF bytes");
  assert.ok((await scoped.createSignedUrl(renditionPath, 30)).error);
  checked(
    await owner.client.rpc("admin_revoke_share", { p_link: shareId }),
    "revoke PDF rendition share",
  );
  assert.ok(
    (await scoped.download(renditionPath)).error,
    "Revocation invalidates an already issued grant",
  );
  assert.equal(
    checked(await redeemPdf("download"), "revoked PDF share denied"),
    null,
  );
  const pdfItem = randomUUID();
  try {
    sql(
      "return the synthetic rendition to private test state",
      `delete from app.audit_event where entity_id='${shareId}';
       delete from app.document where media_asset_id='${renditionId}';
       update app.media_asset set visibility='private' where id='${renditionId}';`,
    );
    const release = {
      p_id: renditionId,
      p_expected: (await documentDetails(renditionId)).updatedAt,
    };
    assert.ok(
      (await anonymous.rpc("admin_authorize_pdf_attachment", release)).error,
    );
    checked(
      await owner.client.rpc("admin_authorize_pdf_attachment", release),
      "authorize PDF for publication",
    );
    const publicPdf = anonymous.storage.from(sharedBucket);
    assert.ok(
      (await publicPdf.download(renditionPath)).error,
      "Authorization does not publish the PDF",
    );
    const update = async (action, data) => {
      const current =
        action === "create"
          ? null
          : checked(
              await owner.client.rpc("admin_record", { p_id: pdfItem }),
              "read synthetic PDF project",
            );
      return checked(
        await owner.client.rpc("admin_edit_record", {
          p_action: action,
          p_id: pdfItem,
          p_expected: current?.item.updated_at ?? "1970-01-01T00:00:00Z",
          p_data: data,
        }),
        action,
      );
    };
    await update("create", {
      id: pdfItem,
      slug: `synthetic-pdf-${run}`,
      kind: "project",
    });
    await update("save", {
      metadata: {
        visibility: "public_view_only",
        sort: 0,
        featured: false,
        fields: {
          category: "web_platform",
          maturity: "in_progress",
          verification: "unverified",
        },
        attachments: [{ id: renditionId, access: "public_download" }],
      },
      translations: Object.fromEntries(
        ["en", "ar", "tr"].map((locale) => [
          locale,
          {
            title: `Synthetic PDF ${locale}`,
            summary: `Synthetic PDF fixture ${locale}`,
            body: { blocks: [] },
          },
        ]),
      ),
    });
    for (const locale of ["en", "ar", "tr"])
      await update("review", { locale, revision: 1 });
    await update("publish", { revision: 1 });
    const links = checked(
      await anonymous
        .from("public_content_attachments")
        .select("id")
        .eq("content_item_id", pdfItem),
      "public PDF attachment",
    );
    assert.equal(links.length, 1);
    assert.equal(
      checked(
        await anonymous.rpc("approved_attachment_path", { p_id: links[0].id }),
        "PDF delivery coordinates",
      ).length,
      1,
    );
    checked(
      await publicPdf.download(renditionPath),
      "approved published PDF bytes",
    );
    await update("withdraw", {});
    assert.ok((await publicPdf.download(renditionPath)).error);
    assert.deepEqual(
      checked(
        await anonymous.rpc("approved_attachment_path", { p_id: links[0].id }),
        "withdrawn PDF delivery",
      ),
      [],
    );
  } finally {
    sql(
      "clean synthetic PDF project",
      `delete from app.content_publication where content_item_id='${pdfItem}';
       delete from app.content_version where content_item_id='${pdfItem}';
       delete from app.content_item where id='${pdfItem}';
       delete from app.audit_event where entity_id='${pdfItem}';`,
    );
  }
} finally {
  sql(
    "clean synthetic PDF rendition fixtures",
    `delete from app.audit_event where entity_id in ('${documentSource}','${renditionId}');
     delete from app.share_link where document_id in (
       select id from app.document where media_asset_id='${renditionId}'
     );
     delete from app.document where media_asset_id in ('${documentSource}','${renditionId}');
     delete from app.media_asset where id in ('${documentSource}','${renditionId}');`,
  );
  for (const [bucket, path] of [
    [vaultBucket, documentSourcePath],
    [sharedBucket, renditionPath],
  ])
    await service.storage.from(bucket).remove([path]);
}
console.log(
  "PDF rendition attestation, stored-byte verification, explicit review, delivery and share creation passed.",
);

const adminCreated = {
  itemIds: [],
  appearanceRevisionIds: [],
  seoRevisionIds: [],
  portraitRevisionIds: [],
};
const previousAppearance = checked(
  await anonymous.from("public_appearance").select("revision_id").single(),
  "local appearance baseline",
).revision_id;
const previousSeo = checked(
  await anonymous.from("public_seo").select("revision_id").single(),
  "local seo baseline",
).revision_id;
assert.match(previousAppearance, /^[0-9a-f-]{36}$/);
assert.match(previousSeo, /^[0-9a-f-]{36}$/);
const attachmentSource = randomUUID();
const attachmentRendition = randomUUID();
const attachmentSourcePath = `${run}/content-source.webp`;
const attachmentPath = `${run}/content-rendition.webp`;
const attachmentObjects = [
  ["eng-bz-originals", attachmentSourcePath],
  [publicBucket, attachmentPath],
];
try {
  for (const [bucket, path] of attachmentObjects) {
    checked(
      await owner.client.storage.from(bucket).upload(path, image, {
        contentType: "image/webp",
        cacheControl: "0",
      }),
      "upload synthetic editorial attachment",
    );
  }
  sql(
    "attest synthetic editorial attachment",
    `insert into app.media_asset (
      id, kind, status, bucket, object_path, mime_type, byte_size, checksum_sha256, visibility,
      is_original, approved_at, approved_by, validation_state, attested_storage_id, attested_storage_version
    )
    select case when object.name='${attachmentSourcePath}' then '${attachmentSource}'::uuid else '${attachmentRendition}'::uuid end,
      'image', 'approved', object.bucket_id, object.name, 'image/webp', ${image.length}, '${checksum}', 'private',
      object.name='${attachmentSourcePath}', now(), '${account}', 'validated', object.id, object.version
    from storage.objects object where
      (object.bucket_id='eng-bz-originals' and object.name='${attachmentSourcePath}')
      or (object.bucket_id='${publicBucket}' and object.name='${attachmentPath}');
    update app.media_asset set derivative_of='${attachmentSource}', derivative_preset='webp-1600-v1', width=16, height=16
    where id='${attachmentRendition}';`,
  );
  await exerciseAdminData({
    owner: owner.client,
    unrelated: unrelated.client,
    anonymous,
    created: adminCreated,
    run,
    checked,
    attachments: {
      original: attachmentSource,
      rendition: attachmentRendition,
      path: attachmentPath,
    },
  });
  await exerciseAdminPortrait({
    owner: owner.client,
    anonymous,
    created: adminCreated,
    checked,
    original,
    derivative,
    path: derivativePath,
  });
} finally {
  const ids = (values) =>
    values.length
      ? values
          .map((id) => {
            assert.match(id, /^[0-9a-f-]{36}$/);
            return `'${id}'`;
          })
          .join(",")
      : "null";
  sql(
    "clean Phase 06 synthetic records",
    `begin;
    delete from app.portrait_revision where id in (${ids(adminCreated.portraitRevisionIds)});
    delete from app.content_publication where content_item_id in (${ids(adminCreated.itemIds)});
    delete from app.content_version where content_item_id in (${ids(adminCreated.itemIds)});
    delete from app.content_item where id in (${ids(adminCreated.itemIds)});
    update app.appearance_revision set status='published' where id='${previousAppearance}';
    update app.appearance_publication set revision_id='${previousAppearance}' where revision_id in (${ids(adminCreated.appearanceRevisionIds)});
    delete from app.appearance_revision where id in (${ids(adminCreated.appearanceRevisionIds)});
    update app.seo_revision set status='published' where id='${previousSeo}';
    update app.seo_publication set revision_id='${previousSeo}' where revision_id in (${ids(adminCreated.seoRevisionIds)});
    delete from app.seo_revision where id in (${ids(adminCreated.seoRevisionIds)});
    delete from app.audit_event where entity_id in (${ids([...adminCreated.itemIds, ...adminCreated.appearanceRevisionIds, ...adminCreated.seoRevisionIds])});
    delete from app.media_asset where id in ('${attachmentSource}', '${attachmentRendition}');
    commit;`,
  );
  for (const [bucket, path] of attachmentObjects)
    checked(
      await service.storage.from(bucket).remove([path]),
      "remove synthetic attachment object",
    );
}

const ownerAccess = checked(
  await owner.client.auth.getSession(),
  "local current session",
).session.access_token;
const replay = (accessToken) =>
  createClient(origin.origin, anonKey, {
    accessToken: async () => accessToken,
  });
const sessionActivity = checked(
  await owner.client.rpc("owner_security_activity"),
  "owner Auth audit projection",
);
assert.ok(sessionActivity.some(({ action }) => action === "login"));
assert.deepEqual(Object.keys(sessionActivity[0]).sort(), [
  "action",
  "occurred_at",
]);

const anotherSession = makeClient(anonKey);
const { email, password } = owner;
const otherAccess = checked(
  await anotherSession.auth.signInWithPassword({
    email,
    password,
  }),
  "second local session",
).session.access_token;
assert.equal(
  checked(
    await replay(otherAccess).rpc("owner_security_context"),
    "second live session",
  ),
  "aal1",
);
checked(
  await owner.client.auth.signOut({ scope: "others" }),
  "revoke other sessions",
);
assert.equal(
  checked(
    await replay(otherAccess).rpc("owner_security_context"),
    "replay of revoked session",
  ),
  "denied",
);
assert.equal(
  checked(
    await replay(ownerAccess).rpc("owner_security_context"),
    "retained current session",
  ),
  "aal2",
);

checked(
  await owner.client.auth.signOut({ scope: "global" }),
  "revoke every session",
);
const replayed = replay(ownerAccess);
assert.equal(
  checked(
    await replayed.rpc("owner_security_context"),
    "replay after global sign-out",
  ),
  "denied",
);
assert.equal(
  (await replayed.rpc("admin_vault_finalize_attested", vaultProof)).error?.code,
  "42501",
);
assert.equal(
  checked(
    await replayed.rpc("search_owner", {
      p_locale: "en",
      p_query: "Synthetic",
    }),
    "Revoked token denied owner search",
  ),
  null,
);
assert.ok(
  (await replayed.storage.from(privateBucket).download(originalPath)).error,
  "revoked JWT cannot access private Storage",
);
assert.deepEqual(
  checked(
    await replayed.rpc("owner_security_activity"),
    "audit after revocation",
  ),
  [],
);
console.log(
  "Provider audit attribution, other/global session revocation and immediate live denial of stale JWTs passed.",
);

const disabledSignup = await anonymous.auth.signUp({
  email: `signup-${run}@example.com`,
  password: randomBytes(32).toString("base64url"),
});
assert.equal(disabledSignup.error?.code, "signup_disabled");
console.log(
  "Public registration is disabled in the isolated Auth configuration.",
);

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { bootstrapSql } from "./db-bootstrap.mjs";

const db = new PGlite();
const migrations = new URL("../supabase/migrations/", import.meta.url);
const ownerUser = randomUUID();
const stranger = randomUUID();
const account = randomUUID();
const session = randomUUID();
const aal1Session = randomUUID();

async function one(sql, args = []) {
  const result = await db.query(sql, args);
  return result.rows[0]?.result;
}
async function as(role, id, aal = "aal2", activeSession = session) {
  await db.exec("reset role");
  await db.query(
    "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
    [
      id ?? "",
      JSON.stringify({ role, sub: id, aal, session_id: activeSession }),
    ],
  );
  if (role !== "postgres") await db.exec(`set role ${role}`);
}

const png = randomUUID();
const pdf = randomUUID();
const pngPath = `${ownerUser}/${png}.png`;
const pdfPath = `${ownerUser}/${pdf}.pdf`;
const checksum = "a".repeat(64);
const pdfChecksum = "b".repeat(64);

function create(args = {}) {
  const values = {
    p_id: png,
    p_kind: "image",
    p_bucket: "eng-bz-originals",
    p_object_path: pngPath,
    p_mime_type: "image/png",
    p_byte_size: 1024,
    p_checksum_sha256: checksum,
    p_original_filename: "synthetic-diagram.png",
    p_width: 320,
    p_height: 240,
    ...args,
  };
  return one(
    `select public.admin_vault_create_asset(
      $1,$2::app.media_kind,$3,$4,$5,$6,$7,$8,$9,$10
    ) result`,
    [
      values.p_id,
      values.p_kind,
      values.p_bucket,
      values.p_object_path,
      values.p_mime_type,
      values.p_byte_size,
      values.p_checksum_sha256,
      values.p_original_filename,
      values.p_width,
      values.p_height,
    ],
  );
}

try {
  await db.exec(bootstrapSql);
  for (const file of readdirSync(migrations)
    .filter((file) => file.endsWith(".sql"))
    .sort())
    await db.exec(readFileSync(new URL(file, migrations), "utf8"));
  await db.query("insert into auth.users(id) values ($1),($2)", [
    ownerUser,
    stranger,
  ]);
  await db.query(
    "insert into auth.sessions(id,user_id,aal) values ($1,$2,'aal2'),($3,$2,'aal1')",
    [session, ownerUser, aal1Session],
  );
  await db.query(
    "insert into app.owner_account(id,auth_user_id,display_name) values ($1,$2,'Synthetic vault owner')",
    [account, ownerUser],
  );

  await as("anon");
  await assert.rejects(() => one("select public.admin_vault_usage() result"), {
    code: "42501",
  });
  await assert.rejects(() => create(), { code: "42501" });

  await as("authenticated", ownerUser, "aal1", aal1Session);
  assert.equal(await one("select public.admin_vault_usage() result"), null);
  await assert.rejects(() => create(), { code: "42501" });

  await as("authenticated", stranger, "aal2");
  assert.equal(await one("select public.admin_vault_usage() result"), null);
  await assert.rejects(() => create(), { code: "42501" });

  await as("authenticated", ownerUser, "aal2");
  assert.deepEqual(await one("select public.admin_vault_usage() result"), {
    bytes: 0,
    files: 0,
    softBytes: 734003200,
    hardBytes: 838860800,
    softFiles: 600,
    hardFiles: 700,
    buckets: [],
  });

  assert.equal(await create(), png);
  assert.equal(await create(), png, "idempotent retry keeps the same asset");
  assert.deepEqual(await one("select public.admin_vault_usage() result"), {
    bytes: 1024,
    files: 1,
    softBytes: 734003200,
    hardBytes: 838860800,
    softFiles: 600,
    hardFiles: 700,
    buckets: [{ bucket: "eng-bz-originals", bytes: 1024, files: 1 }],
  });
  const stored = await db.query(
    "select status,visibility,is_original,validation_state,scan_state,original_filename,created_by from app.media_asset where id=$1",
    [png],
  );
  assert.deepEqual(stored.rows[0], {
    status: "draft",
    visibility: "private",
    is_original: true,
    validation_state: "validated",
    scan_state: "unavailable",
    original_filename: "synthetic-diagram.png",
    created_by: account,
  });
  assert.equal(
    await one(
      "select count(*)::int result from app.audit_event where action='vault.upload' and entity_id=$1",
      [png],
    ),
    1,
  );

  await as("anon");
  assert.equal(
    await one(
      "select count(*)::int result from public.public_media where id=$1",
      [png],
    ),
    0,
  );

  await as("authenticated", ownerUser, "aal2");
  await assert.rejects(() => create({ p_checksum_sha256: "c".repeat(64) }), {
    code: "23505",
  });
  await assert.rejects(() => create({ p_object_path: "../escape.png" }), {
    code: "22023",
  });
  await assert.rejects(() => create({ p_object_path: pngPath + ".png" }), {
    code: "22023",
  });
  await assert.rejects(() => create({ p_bucket: "eng-bz-portraits" }), {
    code: "22023",
  });
  await assert.rejects(
    () => create({ p_kind: "document", p_mime_type: "image/jpeg" }),
    { code: "22023" },
  );
  await assert.rejects(() => create({ p_width: 8 }), { code: "22023" });
  await assert.rejects(() => create({ p_width: 9000 }), { code: "22023" });
  await assert.rejects(() => create({ p_width: null }), { code: "22023" });
  await assert.rejects(() => create({ p_byte_size: 15728641 }), {
    code: "22023",
  });
  await assert.rejects(() => create({ p_byte_size: 0 }), { code: "22023" });
  await assert.rejects(
    () => create({ p_original_filename: "private/scan.png" }),
    { code: "22023" },
  );
  await assert.rejects(
    () => create({ p_original_filename: "scan\u0001.png" }),
    { code: "22023" },
  );
  await assert.rejects(() => create({ p_checksum_sha256: "not-a-hash" }), {
    code: "22023",
  });

  assert.equal(
    await create({
      p_id: pdf,
      p_kind: "document",
      p_object_path: pdfPath,
      p_mime_type: "application/pdf",
      p_byte_size: 2048,
      p_checksum_sha256: pdfChecksum,
      p_original_filename: "synthetic-report.pdf",
      p_width: null,
      p_height: null,
    }),
    pdf,
  );
  const dimensionedPdf = randomUUID();
  await assert.rejects(
    () =>
      create({
        p_id: dimensionedPdf,
        p_kind: "document",
        p_object_path: `${ownerUser}/${dimensionedPdf}.pdf`,
        p_mime_type: "application/pdf",
        p_byte_size: 2048,
        p_checksum_sha256: "d".repeat(64),
        p_original_filename: "false-dimensions.pdf",
        p_width: 320,
        p_height: 240,
      }),
    { code: "22023" },
  );

  await as("postgres");
  await db.query(
    "update app.site_setting set value='true'::jsonb where key='admin_maintenance_mode'",
  );
  await as("authenticated", ownerUser, "aal2");
  const blockedId = randomUUID();
  await assert.rejects(
    () =>
      create({
        p_id: blockedId,
        p_object_path: `${ownerUser}/${blockedId}.png`,
        p_checksum_sha256: "e".repeat(64),
      }),
    { code: "55000" },
  );

  await as("postgres");
  await db.query(
    "update app.site_setting set value='false'::jsonb where key='admin_maintenance_mode'",
  );
  await db.query("update app.media_asset set byte_size=838860800 where id=$1", [
    png,
  ]);
  await as("authenticated", ownerUser, "aal2");
  const overflowing = randomUUID();
  await assert.rejects(
    () =>
      create({
        p_id: overflowing,
        p_object_path: `${ownerUser}/${overflowing}.png`,
        p_checksum_sha256: "f".repeat(64),
      }),
    { code: "54000" },
  );

  await as("postgres");
  await db.query("update app.media_asset set byte_size=1024 where id=$1", [
    png,
  ]);
  await db.query(
    "update app.media_asset set validation_state='deletion_pending' where id=$1",
    [pdf],
  );
  await as("authenticated", ownerUser, "aal2");
  assert.deepEqual(await one("select public.admin_vault_usage() result"), {
    bytes: 1024,
    files: 1,
    softBytes: 734003200,
    hardBytes: 838860800,
    softFiles: 600,
    hardFiles: 700,
    buckets: [{ bucket: "eng-bz-originals", bytes: 1024, files: 1 }],
  });

  await as("postgres");
  const pendingId = randomUUID();
  await db.query(
    `insert into app.media_asset (id,kind,bucket,object_path,mime_type,byte_size,checksum_sha256)
     values ($1,'image','eng-bz-originals',$2,'image/png',1,$3)`,
    [pendingId, `fixture/${pendingId}.png`, "1".repeat(64)],
  );
  assert.equal(
    await one(
      "select validation_state result from app.media_asset where id=$1",
      [pendingId],
    ),
    "pending",
  );
  await assert.rejects(
    () =>
      db.query(
        "update app.media_asset set original_filename='bad/name.png' where id=$1",
        [png],
      ),
    { code: "23514" },
  );
  await as("postgres");
  await db.query("delete from app.media_asset where id=$1", [pendingId]);

  console.log(
    "Vault SQL verified AAL2/owner isolation, private originals, idempotent finalize, path/format/size/quota rejection, maintenance and audit.",
  );
} finally {
  await db.close();
}

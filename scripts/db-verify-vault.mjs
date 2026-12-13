import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";
import { bootstrapSql, createVerificationDatabase } from "./db-bootstrap.mjs";
import {
  attestVaultDerivative,
  attestVaultDocumentRendition,
  attestVaultUpload,
} from "../src/lib/vault/attestation.ts";

const db = createVerificationDatabase();
const migrations = new URL("../supabase/migrations/", import.meta.url);
const ownerUser = randomUUID();
const stranger = randomUUID();
const account = randomUUID();
const session = randomUUID();
const aal1Session = randomUUID();
const otherSession = randomUUID();
const key = randomBytes(32).toString("hex");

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
const imageChecksum = "a".repeat(64);
const pdfChecksum = "b".repeat(64);
const extensions = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

// The managed Storage service creates the object before the server finalizes
// metadata. This helper mirrors the exact owner, path, size and MIME values.
async function putObject({
  id = png,
  bucket = "eng-bz-originals",
  mime = "image/png",
  size = 1024,
  owner = ownerUser,
  metadataMime = mime,
} = {}) {
  await as("postgres");
  await db.query(
    `insert into storage.objects (bucket_id,name,owner,metadata,id,version)
     values ($1,$2,$3,$4::jsonb,$5::uuid,$5::uuid::text)`,
    [
      bucket,
      `${ownerUser}/${id}.${extensions[mime]}`,
      owner,
      JSON.stringify({ size, mimetype: metadataMime }),
      id,
    ],
  );
  await as("authenticated", ownerUser, "aal2");
}

async function dropObjects(ids) {
  await as("postgres");
  await db.query(
    `delete from storage.objects
     where bucket_id in ('eng-bz-originals','eng-bz-portraits')
       and name like any ($1::text[])`,
    [ids.map((id) => `${ownerUser}/${id}.%`)],
  );
  await as("authenticated", ownerUser, "aal2");
}

function create(args = {}, { issuedAt, signature, version, storageId } = {}) {
  const values = {
    p_id: png,
    p_kind: "image",
    p_bucket: "eng-bz-originals",
    p_object_path: pngPath,
    p_mime_type: "image/png",
    p_byte_size: 1024,
    p_checksum_sha256: imageChecksum,
    p_original_filename: "synthetic-diagram.png",
    p_width: 320,
    p_height: 240,
    ...args,
  };
  const proof = attestVaultUpload(
    key,
    { user: ownerUser, session },
    { id: storageId ?? values.p_id, version: version ?? values.p_id },
    values,
    issuedAt,
  );
  return one(
    `select public.admin_vault_finalize_attested(
      $1,$2::app.media_kind,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14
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
      proof.p_storage_id,
      proof.p_storage_version,
      proof.p_issued_at,
      signature ?? proof.p_proof,
      values.p_width,
      values.p_height,
    ],
  );
}

function emptyUsage() {
  return {
    bytes: 0,
    files: 0,
    softBytes: 734003200,
    hardBytes: 838860800,
    softFiles: 600,
    hardFiles: 700,
    storageBytes: 0,
    storageFiles: 0,
    pendingBytes: 0,
    pendingFiles: 0,
    orphanBytes: 0,
    orphanFiles: 0,
    budgetBytes: 0,
    budgetFiles: 0,
    derivativeBytes: 0,
    derivativeBudget: 209715200,
    buckets: [],
  };
}

try {
  await db.exec(bootstrapSql);
  for (const file of readdirSync(migrations)
    .filter((file) => file.endsWith(".sql"))
    .sort())
    await db.exec(readFileSync(new URL(file, migrations), "utf8"));
  await db.query(
    "insert into vault.decrypted_secrets values ('eng_bz_vault_processing_v1', $1)",
    [key],
  );
  await db.query("insert into auth.users(id) values ($1),($2)", [
    ownerUser,
    stranger,
  ]);
  await db.query(
    "insert into auth.sessions(id,user_id,aal) values ($1,$2,'aal2'),($3,$2,'aal1'),($4,$2,'aal2')",
    [session, ownerUser, aal1Session, otherSession],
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
  await assert.rejects(() => one("select public.admin_vault_list() result"), {
    code: "42501",
  });

  await as("authenticated", ownerUser, "aal2");
  assert.deepEqual(
    await one("select public.admin_vault_usage() result"),
    emptyUsage(),
  );

  await putObject();
  await assert.rejects(
    () =>
      one(
        "select public.admin_vault_create_asset($1, 'image', 'eng-bz-originals', $2, 'image/png', 1024, $3, 'synthetic.png', 320, 240)",
        [png, pngPath, imageChecksum],
      ),
    { code: "42501" },
  );
  await assert.rejects(() => create({}, { signature: "0".repeat(64) }), {
    code: "42501",
  });
  const currentProof = attestVaultUpload(
    key,
    { user: ownerUser, session },
    { id: png, version: png },
    {
      p_id: png,
      p_kind: "image",
      p_bucket: "eng-bz-originals",
      p_object_path: pngPath,
      p_mime_type: "image/png",
      p_byte_size: 1024,
      p_checksum_sha256: imageChecksum,
      p_original_filename: "synthetic-diagram.png",
      p_width: 320,
      p_height: 240,
    },
  );
  const otherObject = randomUUID();
  await assert.rejects(
    () =>
      create(
        { p_id: otherObject, p_object_path: `${ownerUser}/${otherObject}.png` },
        { signature: currentProof.p_proof, issuedAt: currentProof.p_issued_at },
      ),
    { code: "42501" },
  );
  await assert.rejects(
    () => create({}, { issuedAt: Math.floor(Date.now() / 1000) - 121 }),
    {
      code: "42501",
    },
  );
  await as("authenticated", ownerUser, "aal2", otherSession);
  await assert.rejects(() => create(), { code: "42501" });
  await as("authenticated", ownerUser);
  assert.equal(
    (await db.query("delete from storage.objects where name=$1", [pngPath]))
      .affectedRows,
    0,
  );
  assert.equal(
    (
      await db.query(
        "update storage.objects set version='changed' where name=$1",
        [pngPath],
      )
    ).affectedRows,
    0,
  );
  await assert.rejects(() => create({}, { version: "old-version" }), {
    code: "23505",
  });
  assert.equal(await create(), png);
  assert.equal(await create(), png, "idempotent retry keeps the same asset");
  assert.deepEqual(await one("select public.admin_vault_usage() result"), {
    ...emptyUsage(),
    bytes: 1024,
    files: 1,
    storageBytes: 1024,
    storageFiles: 1,
    budgetBytes: 1024,
    budgetFiles: 1,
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

  // Finalization must prove the object belongs to the live uploader and that
  // its size and MIME type match, not merely that a path string was sent.
  const wrongSize = randomUUID();
  await putObject({ id: wrongSize, size: 2048 });
  await assert.rejects(
    () =>
      create({
        p_id: wrongSize,
        p_object_path: `${ownerUser}/${wrongSize}.png`,
        p_checksum_sha256: "9".repeat(64),
      }),
    { code: "P0001" },
  );
  const wrongOwner = randomUUID();
  await putObject({ id: wrongOwner, owner: stranger });
  await assert.rejects(
    () =>
      create({
        p_id: wrongOwner,
        p_object_path: `${ownerUser}/${wrongOwner}.png`,
        p_checksum_sha256: "9".repeat(64),
      }),
    { code: "P0001" },
  );
  const wrongMime = randomUUID();
  await putObject({ id: wrongMime, metadataMime: "image/jpeg" });
  await assert.rejects(
    () =>
      create({
        p_id: wrongMime,
        p_object_path: `${ownerUser}/${wrongMime}.png`,
        p_checksum_sha256: "9".repeat(64),
      }),
    { code: "P0001" },
  );
  const missingObject = randomUUID();
  await assert.rejects(
    () =>
      create({
        p_id: missingObject,
        p_object_path: `${ownerUser}/${missingObject}.png`,
        p_checksum_sha256: "9".repeat(64),
      }),
    { code: "P0001" },
  );
  await dropObjects([wrongSize, wrongOwner, wrongMime]);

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

  await putObject({
    id: pdf,
    mime: "application/pdf",
    size: 2048,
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

  // Vault listing, search, details, rename and review are owner-only.
  const list = await one(
    "select public.admin_vault_list('synthetic-diagram','','','','newest',0,20) result",
  );
  assert.equal(list.total, 1);
  assert.equal(list.records[0].filename, "synthetic-diagram.png");
  assert.equal(list.records[0].scanState, "unavailable");
  assert.equal(list.records[0].attachments, 0);

  const all = await one("select public.admin_vault_list() result");
  assert.equal(all.total, 2);
  assert.ok(!JSON.stringify(all).includes("object_path"));
  assert.ok(!JSON.stringify(all).includes("bucket"));
  await assert.rejects(
    () => one("select public.admin_vault_list('','','','','sideways') result"),
    { code: "22023" },
  );

  const details = await one("select public.admin_vault_details($1) result", [
    png,
  ]);
  assert.equal(details.asset.filename, "synthetic-diagram.png");
  assert.equal(details.asset.visibility, "private");
  assert.equal(details.asset.validationState, "validated");
  assert.deepEqual(details.translations, []);
  assert.deepEqual(details.dependencies, {
    content: 0,
    documents: 0,
    shares: 0,
    portraitOriginal: 0,
    portraitDerivative: 0,
  });

  let updatedAt = (
    await db.query("select updated_at from app.media_asset where id=$1", [png])
  ).rows[0].updated_at;
  await as("authenticated", ownerUser, "aal2");
  await assert.rejects(
    () =>
      one(
        "select public.admin_vault_rename($1,'stale.png','2000-01-01T00:00:00Z') result",
        [png],
      ),
    { code: "40001" },
  );
  const renamed = await one(
    "select public.admin_vault_rename($1,'renamed-diagram.png',$2) result",
    [png, updatedAt],
  );
  assert.ok(renamed.updatedAt);
  updatedAt = renamed.updatedAt;
  assert.equal(
    await one(
      "select original_filename result from app.media_asset where id=$1",
      [png],
    ),
    "renamed-diagram.png",
  );

  const approved = await one(
    "select public.admin_vault_review($1,'approve',$2) result",
    [png, updatedAt],
  );
  assert.equal(approved.status, "approved");
  assert.equal(approved.validationState, "validated");
  const sourceQuery = "select public.admin_vault_derivative_source($1) result";
  assert.equal((await one(sourceQuery, [png])).objectId, png);
  await db.exec("begin");
  try {
    await as("postgres");
    await db.query(
      "update app.media_asset set attested_storage_id=null, attested_storage_version=null where id=$1",
      [png],
    );
    await as("authenticated", ownerUser);
    assert.equal(await one(sourceQuery, [png]), null);
  } finally {
    await db.exec("rollback");
  }
  await as("authenticated", ownerUser);
  const { derivativeId } = await one(sourceQuery, [png]);
  await putObject({
    id: derivativeId,
    bucket: "eng-bz-public-media",
    mime: "image/webp",
    size: 512,
  });
  const derivativeProof = attestVaultDerivative(
    key,
    { user: ownerUser, session },
    {
      p_source: png,
      p_source_object: png,
      p_source_version: png,
      p_object: derivativeId,
      p_version: derivativeId,
      p_sha256: imageChecksum,
      p_bytes: 512,
      p_width: 320,
      p_height: 240,
    },
  );
  const registerDerivative = () =>
    one(
      "select public.admin_vault_register_derivative($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) result",
      Object.values(derivativeProof),
    );
  await as("postgres");
  await db.query("update app.media_asset set byte_size=838860800 where id=$1", [
    pdf,
  ]);
  await as("authenticated", ownerUser);
  await assert.rejects(registerDerivative, { code: "54000" });
  await as("postgres");
  await db.query("update app.media_asset set byte_size=2048 where id=$1", [
    pdf,
  ]);
  await as("authenticated", ownerUser);
  assert.equal(await registerDerivative(), derivativeId);
  assert.equal(await registerDerivative(), derivativeId);
  const derivativeDetails = await one(
    "select public.admin_vault_details($1) result",
    [derivativeId],
  );
  assert.equal(derivativeDetails.asset.status, "draft");
  await assert.rejects(
    () =>
      one(
        "select public.admin_vault_review($1,'approve','2000-01-01T00:00:00Z') result",
        [derivativeId],
      ),
    { code: "40001" },
  );
  assert.equal(
    (
      await one("select public.admin_vault_review($1,'approve',$2) result", [
        derivativeId,
        derivativeDetails.asset.updatedAt,
      ])
    ).status,
    "approved",
  );
  assert.equal(
    await one(
      "select visibility::text result from app.media_asset where id=$1",
      [derivativeId],
    ),
    "private",
  );
  await db.exec("begin");
  try {
    await as("postgres");
    const storedDerivativeId = randomUUID();
    await db.query("update app.media_asset set id=$1 where id=$2", [
      storedDerivativeId,
      derivativeId,
    ]);
    await as("authenticated", ownerUser);
    const savedSource = await one(sourceQuery, [png]);
    assert.equal(savedSource.registered, true);
    assert.equal(savedSource.derivativeId, storedDerivativeId);
  } finally {
    await db.exec("rollback");
  }
  await as("postgres");
  await db.query("delete from app.audit_event where entity_id=$1", [
    derivativeId,
  ]);
  await db.query("delete from app.media_asset where id=$1", [derivativeId]);
  await db.query("delete from storage.objects where id=$1", [derivativeId]);
  await as("authenticated", ownerUser);
  assert.equal(
    await one(
      "select visibility::text result from app.media_asset where id=$1",
      [png],
    ),
    "private",
  );

  // A separately prepared PDF rendition stays a private draft until the owner
  // approves it. The original remains private and is never served directly.
  const pdfDetails = await one("select public.admin_vault_details($1) result", [
    pdf,
  ]);
  assert.equal(pdfDetails.asset.status, "draft");
  const pdfApproved = await one(
    "select public.admin_vault_review($1,'approve',$2) result",
    [pdf, pdfDetails.asset.updatedAt],
  );
  assert.equal(pdfApproved.status, "approved");
  const documentSourceQuery =
    "select public.admin_vault_document_source($1) result";
  const documentSource = await one(documentSourceQuery, [pdf]);
  assert.equal(documentSource.objectId, pdf);
  assert.equal(documentSource.mime, "application/pdf");
  assert.deepEqual(documentSource.renditions, []);
  assert.equal(await one(documentSourceQuery, [png]), null);

  const renditionId = randomUUID();
  await putObject({
    id: renditionId,
    bucket: "eng-bz-shared-documents",
    mime: "application/pdf",
    size: 4096,
  });
  const renditionProof = attestVaultDocumentRendition(
    key,
    { user: ownerUser, session },
    {
      p_id: renditionId,
      p_source: pdf,
      p_source_object: pdf,
      p_source_version: pdf,
      p_preset: "pdf-prepared-v1",
      p_object: renditionId,
      p_version: renditionId,
      p_sha256: "c".repeat(64),
      p_bytes: 4096,
      p_filename: "prepared-report.pdf",
    },
  );
  const registerRendition = (overrides = {}) =>
    one(
      "select public.admin_vault_register_document_rendition($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) result",
      Object.values({ ...renditionProof, ...overrides }),
    );
  await assert.rejects(() => registerRendition({ p_proof: "0".repeat(64) }), {
    code: "42501",
  });
  await assert.rejects(() => registerRendition({ p_preset: "pdf-other-v1" }), {
    code: "22023",
  });
  const wrongSizeProof = attestVaultDocumentRendition(
    key,
    { user: ownerUser, session },
    {
      p_id: renditionId,
      p_source: pdf,
      p_source_object: pdf,
      p_source_version: pdf,
      p_preset: "pdf-prepared-v1",
      p_object: renditionId,
      p_version: renditionId,
      p_sha256: "c".repeat(64),
      p_bytes: 4097,
      p_filename: "prepared-report.pdf",
    },
  );
  await assert.rejects(
    () =>
      registerRendition({
        p_bytes: 4097,
        p_proof: wrongSizeProof.p_proof,
        p_issued: wrongSizeProof.p_issued,
      }),
    { code: "23505" },
  );
  assert.equal(await registerRendition(), renditionId);
  assert.equal(await registerRendition(), renditionId);
  const renditionDetails = await one(
    "select public.admin_vault_details($1) result",
    [renditionId],
  );
  assert.equal(renditionDetails.asset.status, "draft");
  assert.equal(renditionDetails.asset.visibility, "private");
  assert.equal(renditionDetails.asset.derivativePreset, "pdf-prepared-v1");
  assert.equal(
    (await one(documentSourceQuery, [pdf])).renditions[0].id,
    renditionId,
  );
  await assert.rejects(
    () =>
      one(
        "select public.admin_vault_register_document_rendition($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) result",
        Object.values({
          ...attestVaultDocumentRendition(
            key,
            { user: ownerUser, session },
            {
              p_id: randomUUID(),
              p_source: pdf,
              p_source_object: pdf,
              p_source_version: pdf,
              p_preset: "pdf-prepared-v1",
              p_object: renditionId,
              p_version: renditionId,
              p_sha256: "c".repeat(64),
              p_bytes: 4096,
              p_filename: "second-report.pdf",
            },
          ),
        }),
      ),
    { code: "23505" },
  );
  const delivery = await one("select public.admin_vault_delivery($1) result", [
    renditionId,
  ]);
  assert.equal(delivery.bucket, "eng-bz-shared-documents");
  assert.equal(delivery.mimeType, "application/pdf");
  await assert.rejects(
    () =>
      one(
        "select public.admin_vault_review($1,'approve','2000-01-01T00:00:00Z') result",
        [renditionId],
      ),
    { code: "40001" },
  );
  const renditionApproved = await one(
    "select public.admin_vault_review($1,'approve',$2) result",
    [renditionId, renditionDetails.asset.updatedAt],
  );
  assert.equal(renditionApproved.status, "approved");
  assert.equal(
    await one(
      "select visibility::text result from app.media_asset where id=$1",
      [renditionId],
    ),
    "private",
  );
  await as("postgres");
  await db.query("delete from app.audit_event where entity_id=$1", [
    renditionId,
  ]);
  await db.query("delete from app.media_asset where id=$1", [renditionId]);
  await db.query("delete from storage.objects where id=$1", [renditionId]);
  await as("authenticated", ownerUser);

  const rejected = await one(
    "select public.admin_vault_review($1,'reject',$2) result",
    [png, approved.updatedAt],
  );
  assert.equal(rejected.status, "draft");
  assert.equal(rejected.validationState, "rejected");
  assert.deepEqual(
    await one(
      "select jsonb_build_object('approved_at', approved_at, 'approved_by', approved_by) result from app.media_asset where id=$1",
      [png],
    ),
    { approved_at: null, approved_by: null },
  );
  assert.equal(
    await one(
      "select count(*)::int result from app.audit_event where entity_id=$1 and action in ('vault.update','vault.approve','vault.reject')",
      [png],
    ),
    3,
  );
  await assert.rejects(
    () =>
      one("select public.admin_vault_review($1,'maybe',$2) result", [
        png,
        rejected.updatedAt,
      ]),
    { code: "22023" },
  );

  // Lifecycle: reversible archive, dependency inspection, fresh reauthentication,
  // staged deletion, resumable finish and direct-update denial.
  async function recentMfa() {
    await db.query("select set_config('request.jwt.claims',$1,false)", [
      JSON.stringify({
        role: "authenticated",
        sub: ownerUser,
        aal: "aal2",
        session_id: session,
        amr: [{ method: "totp", timestamp: Math.floor(Date.now() / 1000) }],
      }),
    ]);
  }
  const life = randomUUID();
  const lifePath = `${ownerUser}/${life}.png`;
  await putObject({ id: life });
  assert.equal(
    await create({
      p_id: life,
      p_object_path: lifePath,
      p_checksum_sha256: "9".repeat(64),
    }),
    life,
  );
  const lifeDetails = () =>
    one("select public.admin_vault_details($1) result", [life]);
  let lifeAsset = (await lifeDetails()).asset;
  await one("select public.admin_vault_review($1,'approve',$2) result", [
    life,
    lifeAsset.updatedAt,
  ]);
  lifeAsset = (await lifeDetails()).asset;
  assert.deepEqual(
    await one("select public.admin_vault_dependencies($1) result", [life]),
    {},
  );
  const lifecycle = (action, expected, confirmation) =>
    one("select public.admin_vault_lifecycle($1,$2,$3,$4) result", [
      life,
      action,
      expected,
      confirmation ?? null,
    ]);
  await as("authenticated", stranger);
  await assert.rejects(() => lifecycle("archive", lifeAsset.updatedAt), {
    code: "42501",
  });
  await as("authenticated", ownerUser, "aal2");
  await assert.rejects(() => lifecycle("archive", "2000-01-01T00:00:00Z"), {
    code: "40001",
  });
  assert.deepEqual(await lifecycle("archive", lifeAsset.updatedAt), {
    state: "saved",
  });
  lifeAsset = (await lifeDetails()).asset;
  assert.equal(lifeAsset.status, "archived");
  await assert.rejects(() => lifecycle("archive", lifeAsset.updatedAt), {
    code: "55000",
  });
  assert.deepEqual(await lifecycle("restore", lifeAsset.updatedAt), {
    state: "saved",
  });
  lifeAsset = (await lifeDetails()).asset;
  assert.equal(lifeAsset.status, "approved");
  await assert.rejects(
    () =>
      db.query(
        "update app.media_asset set validation_state='deletion_pending' where id=$1",
        [life],
      ),
    { code: "55000" },
  );
  assert.deepEqual(await lifecycle("archive", lifeAsset.updatedAt), {
    state: "saved",
  });
  lifeAsset = (await lifeDetails()).asset;
  await assert.rejects(
    () => lifecycle("stage_delete", lifeAsset.updatedAt, "delete"),
    { code: "42501" },
  );
  await assert.rejects(
    () => lifecycle("stage_delete", lifeAsset.updatedAt, "DELETE"),
    { code: "42501" },
  );
  await recentMfa();
  const dependencyId = randomUUID();
  await as("postgres");
  await db.query(
    `insert into app.document (id, media_asset_id, kind, title)
     values ($1,$2,'image','Synthetic lifecycle dependency')`,
    [dependencyId, life],
  );
  await as("authenticated", ownerUser, "aal2");
  await recentMfa();
  assert.deepEqual(
    await one("select public.admin_vault_dependencies($1) result", [life]),
    { document: 1 },
  );
  await assert.rejects(
    () => lifecycle("stage_delete", lifeAsset.updatedAt, "DELETE"),
    { code: "55000" },
  );
  await as("postgres");
  await db.query("delete from app.document where id=$1", [dependencyId]);
  await as("authenticated", ownerUser, "aal2");
  await recentMfa();
  assert.equal(
    (await lifecycle("stage_delete", lifeAsset.updatedAt, "DELETE")).state,
    "deletion_pending",
  );
  await assert.rejects(
    () =>
      db.query(
        `insert into app.document (media_asset_id, kind, title)
         values ($1,'image','Blocked dependency')`,
        [life],
      ),
    { code: "55000" },
  );
  lifeAsset = (await lifeDetails()).asset;
  assert.equal(lifeAsset.validationState, "deletion_pending");
  await assert.rejects(() => lifecycle("archive", lifeAsset.updatedAt), {
    code: "55000",
  });
  await assert.rejects(
    () => lifecycle("finish_delete", lifeAsset.updatedAt, "DELETE"),
    { code: "55000" },
  );
  await as("postgres");
  await db.query("delete from storage.objects where id=$1", [life]);
  await as("authenticated", ownerUser, "aal2");
  await recentMfa();
  assert.deepEqual(
    await lifecycle("finish_delete", lifeAsset.updatedAt, "DELETE"),
    {
      state: "deleted",
    },
  );
  assert.deepEqual(
    await lifecycle("finish_delete", lifeAsset.updatedAt, "DELETE"),
    {
      state: "deleted",
    },
  );

  // Orphan inventory and claim recovery: an unregistered object becomes
  // claimable only after the grace period, and a removed claim can resume.
  const orphanId = randomUUID();
  const orphanPath = `${ownerUser}/${orphanId}.webp`;
  await as("postgres");
  await db.query(
    `insert into storage.objects (bucket_id,name,owner,metadata,id,version,updated_at)
     values ('eng-bz-public-media',$1,$2,$3::jsonb,$4::uuid,$4::text,now()-interval '30 minutes')`,
    [
      orphanPath,
      ownerUser,
      JSON.stringify({ size: 2048, mimetype: "image/webp" }),
      orphanId,
    ],
  );
  await as("authenticated", ownerUser, "aal2");
  const orphanInventory = await one(
    "select public.admin_vault_orphans() result",
  );
  assert.ok(
    orphanInventory.some((entry) => entry.id === orphanId && entry.eligible),
  );
  const changeOrphan = (action) =>
    one("select public.admin_vault_orphan_change($1,$2,'DELETE') result", [
      orphanId,
      action,
    ]);
  await assert.rejects(() => changeOrphan("stage"), { code: "42501" });
  await recentMfa();
  assert.deepEqual(await changeOrphan("stage"), {
    bucket: "eng-bz-public-media",
    path: orphanPath,
  });
  await as("postgres");
  await db.query("delete from storage.objects where id=$1", [orphanId]);
  await as("authenticated", ownerUser, "aal2");
  await recentMfa();
  assert.deepEqual(await changeOrphan("stage"), { state: "bytes_removed" });
  assert.deepEqual(await changeOrphan("finish"), { state: "deleted" });
  assert.deepEqual(await changeOrphan("finish"), { state: "deleted" });
  await as("postgres");
  await db.query("delete from app.audit_event where entity_id=$1", [life]);
  await db.query("delete from app.audit_event where entity_id=$1", [orphanId]);
  await as("authenticated", ownerUser, "aal2");

  await as("postgres");
  await db.query("select set_config('app.vault_lifecycle','on',false)");
  await db.query(
    "update app.media_asset set validation_state='deletion_pending' where id=$1",
    [pdf],
  );
  await db.query("select set_config('app.vault_lifecycle','',false)");
  await as("authenticated", ownerUser, "aal2");
  await assert.rejects(
    () =>
      one("select public.admin_vault_rename($1,'late.pdf',$2) result", [
        pdf,
        updatedAt,
      ]),
    { code: "55000" },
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
  const overflowing = randomUUID();
  await putObject({ id: overflowing });
  await assert.rejects(
    () =>
      create({
        p_id: overflowing,
        p_object_path: `${ownerUser}/${overflowing}.png`,
        p_checksum_sha256: "f".repeat(64),
      }),
    { code: "54000" },
  );

  // A rejected finalize leaves a real orphaned object. Usage must count it so
  // storage budgets never hide uploads that lack metadata.
  await as("authenticated", ownerUser, "aal2");
  const usageWithOrphan = await one("select public.admin_vault_usage() result");
  assert.equal(usageWithOrphan.orphanFiles, 1);
  assert.equal(usageWithOrphan.orphanBytes, 1024);

  await as("postgres");
  await db.query("update app.media_asset set byte_size=1024 where id=$1", [
    png,
  ]);
  await as("authenticated", ownerUser, "aal2");
  await dropObjects([overflowing]);
  assert.deepEqual(await one("select public.admin_vault_usage() result"), {
    ...emptyUsage(),
    bytes: 1024,
    files: 1,
    storageBytes: 3072,
    storageFiles: 2,
    pendingBytes: 2048,
    pendingFiles: 1,
    budgetBytes: 3072,
    budgetFiles: 2,
    buckets: [{ bucket: "eng-bz-originals", bytes: 3072, files: 2 }],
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
    "Vault SQL verified AAL2/owner isolation, storage-backed finalize, private originals, list/details/rename/review, orphan-aware budgets, path/format/size rejection, maintenance and audit.",
  );
} finally {
  await db.close();
}

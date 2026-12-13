import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHmac, randomUUID } from "node:crypto";
import { bootstrapSql, createVerificationDatabase } from "./db-bootstrap.mjs";
import appearance from "../src/lib/design/default-appearance.json" with { type: "json" };

const db = createVerificationDatabase();
const migrations = new URL("../supabase/migrations/", import.meta.url);
const user = randomUUID();
const stranger = randomUUID();
const account = randomUUID();
const session = randomUUID();
const item = randomUUID();
const epoch = "1970-01-01T00:00:00Z";

async function one(sql, args = []) {
  const result = await db.query(sql, args);
  return result.rows[0]?.result;
}
async function as(role, id, aal) {
  await db.exec("reset role");
  await db.query(
    "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
    [id ?? "", JSON.stringify({ role, sub: id, aal, session_id: session })],
  );
  if (role !== "postgres") await db.exec(`set role ${role}`);
}
async function edit(action, id, expected, data = {}) {
  return one("select public.admin_edit_record($1,$2,$3,$4) result", [
    action,
    id,
    expected,
    JSON.stringify(data),
  ]);
}
const read = (id = item) => one("select public.admin_record($1) result", [id]);
const studio = (kind) =>
  one("select public.admin_studio_versions($1) result", [kind]);
const applyStudio = (kind, action, source, live, config) =>
  one("select public.admin_studio_change($1,$2,$3,$4,$5) result", [
    kind,
    action,
    source,
    live,
    JSON.stringify(config ?? null),
  ]);
const draft = Object.fromEntries(
  ["en", "ar", "tr"].map((locale) => [
    locale,
    {
      title: `Synthetic ${locale}`,
      summary: `Distinct summary ${locale}`,
      body: { blocks: [{ type: "paragraph", content: [`Text ${locale}`] }] },
    },
  ]),
);
const metadata = {
  visibility: "public_view_only",
  sort: 2,
  featured: true,
  fields: {
    category: "web_platform",
    maturity: "in_progress",
    verification: "unverified",
  },
};

try {
  await db.exec(bootstrapSql);
  for (const file of readdirSync(migrations)
    .filter((file) => file.endsWith(".sql"))
    .sort())
    await db.exec(readFileSync(new URL(file, migrations), "utf8"));
  await db.query("insert into auth.users(id) values ($1),($2)", [
    user,
    stranger,
  ]);
  await db.query(
    "insert into auth.sessions(id,user_id,aal) values ($1,$2,'aal2')",
    [session, user],
  );
  await db.query(
    "insert into app.owner_account(id,auth_user_id,display_name) values ($1,$2,'Synthetic admin')",
    [account, user],
  );

  await as("anon");
  await assert.rejects(() => one("select public.admin_overview() result"), {
    code: "42501",
  });
  await assert.rejects(
    () =>
      edit("create", item, epoch, {
        id: item,
        kind: "project",
        slug: "fictional-admin",
      }),
    { code: "42501" },
  );
  for (const [id, aal] of [
    [stranger, "aal2"],
    [user, "aal1"],
  ]) {
    await as("authenticated", id, aal);
    assert.equal(await one("select public.admin_overview() result"), null);
    assert.equal(await read(), null);
    assert.equal(await studio("appearance"), null);
    await assert.rejects(
      () =>
        edit("create", item, epoch, {
          id: item,
          kind: "project",
          slug: "fictional-admin",
        }),
      { code: "42501" },
    );
  }

  await as("authenticated", user, "aal2");
  assert.equal((await one("select public.admin_overview() result")).total, 0);
  assert.equal(
    await edit("create", item, epoch, {
      id: item,
      kind: "project",
      slug: "fictional-admin",
    }),
    item,
  );
  assert.equal(
    await edit("create", item, epoch, {
      id: item,
      kind: "project",
      slug: "fictional-admin",
    }),
    item,
  );
  const created = await read();
  assert.equal(created.item.visibility, "private");
  assert.equal(
    (await one("select public.admin_overview() result")).translations,
    1,
  );
  const partial = structuredClone(draft);
  partial.tr.title = "";
  await edit("save", item, created.item.updated_at, {
    metadata,
    translations: partial,
  });
  const missing = await read();
  assert.equal(missing.translations.tr.complete, false);
  await assert.rejects(
    () =>
      edit("publish", item, missing.item.updated_at, {
        revision: missing.revision,
      }),
    /incomplete or unreviewed/,
  );
  await assert.rejects(
    () =>
      edit("review", item, created.item.updated_at, {
        locale: "en",
        revision: 1,
      }),
    { code: "40001" },
  );
  const unsafe = structuredClone(draft);
  unsafe.en.body.blocks = [
    {
      type: "paragraph",
      content: [{ text: "Test", href: "javascript:void(0)" }],
    },
  ];
  await assert.rejects(
    () =>
      edit("save", item, missing.item.updated_at, {
        metadata,
        translations: unsafe,
      }),
    { code: "22023" },
  );
  await edit("save", item, missing.item.updated_at, {
    metadata,
    translations: draft,
  });
  for (const locale of ["en", "ar", "tr"]) {
    const row = await read();
    await edit("review", item, row.item.updated_at, {
      locale,
      revision: row.revision,
    });
  }
  const row = await read();
  await edit("publish", item, row.item.updated_at, { revision: row.revision });
  const live = await read();
  await as("anon");
  const search = (language, term) =>
    one("select public.search_published($1,$2) result", [language, term]);
  const dialect = await one(
    "select array[app.search_normalize('إِنْجَاز'),app.search_normalize('IŞIK İşi')] result",
  );
  assert.deepEqual(dialect, ["انجاز", "işik işi"]);
  assert.ok(
    (await search("tr", draft.tr.title)).some(
      (match) => match.item_id === item,
    ),
  );
  assert.deepEqual(await search("en", draft.tr.title), []);
  await assert.rejects(
    () => one("select public.search_owner('tr','test') result"),
    { code: "42501" },
  );
  await as("authenticated", user, "aal1");
  assert.equal(
    await one("select public.search_owner('tr','test') result"),
    null,
  );
  await as("authenticated", user, "aal2");
  assert.equal(live.history.length, 1);
  assert.equal(live.live, 1);
  assert.equal(live.item.status, "published");
  const cardSource = randomUUID();
  await edit("create", cardSource, epoch, {
    id: cardSource,
    kind: "profile",
    slug: "synthetic-card-profile",
  });
  await edit("save", cardSource, (await read(cardSource)).item.updated_at, {
    metadata: {
      ...metadata,
      fields: { email: "synthetic-card@example.invalid" },
    },
    translations: draft,
  });
  for (const locale of ["en", "ar", "tr"]) {
    const pending = await read(cardSource);
    await edit("review", cardSource, pending.item.updated_at, {
      locale,
      revision: pending.revision,
    });
  }
  const reviewedCardSource = await read(cardSource);
  await edit("publish", cardSource, reviewedCardSource.item.updated_at, {
    revision: reviewedCardSource.revision,
  });
  const cardSettings = {
    order: ["title"],
    portrait: false,
    portfolio: false,
    links: false,
    email: true,
    // NANP reserves 555-0100 through 555-0199 for fictional use.
    phone: `+1${"202-555-0105".replaceAll("-", "")}`,
    translations: {
      en: { title: "Synthetic engineer", bio: "Hidden note" },
      ar: { title: "مهندس اختباري" },
      tr: { title: "Sentetik mühendis" },
    },
  };
  const saveCard = (variant) =>
    one("select public.business_card_change('save',null,null,$1,$2) result", [
      cardSource,
      { ...cardSettings, variant },
    ]);
  const cardView = (preview = null) =>
    one("select public.business_card_read('en',$1) result", [preview]);
  const stagedCard = await saveCard("signature");
  for (const variant of [
    "editorial",
    "compact",
    "profile",
    "centered",
    "technical",
  ]) {
    assert.equal((await cardView(await saveCard(variant))).variant, variant);
  }
  assert.equal((await cardView(stagedCard)).variant, "signature");
  await assert.rejects(() => saveCard("unknown"), { code: "22023" });
  await as("anon");
  assert.equal(await cardView(stagedCard), null);
  assert.equal(await cardView(), null);
  await as("authenticated", user, "aal2");
  assert.deepEqual((await cardView(stagedCard)).fields, {
    title: "Synthetic engineer",
  });
  await one("select public.business_card_change('publish',$1) result", [
    stagedCard,
  ]);
  await as("anon");
  assert.equal((await cardView()).email, null);
  assert.equal((await cardView()).phone, null);
  await as("authenticated", user, "aal2");
  await one("select public.business_card_change('withdraw',null,$1) result", [
    stagedCard,
  ]);
  await as("anon");
  assert.equal(await cardView(), null);
  await as("authenticated", user, "aal2");
  await as("postgres");
  const intakeKey = randomUUID().replaceAll("-", "").repeat(2);
  await db.query(
    "insert into vault.decrypted_secrets values ('eng_bz_contact_intake_v1',$1)",
    [intakeKey],
  );
  await as("anon");
  const contact = {
    id: randomUUID(),
    locale: "ar",
    category: "research",
    name: "مرسل اختباري",
    email: "synthetic-intake@example.invalid",
    subject: "طلب اصطناعي",
    body: "Test\nرسالة اختبار",
  };
  const issue = Math.floor(Date.now() / 1000);
  const deliver = (record, proof = signInquiry(intakeKey, record, issue)) =>
    one("select public.contact_accept($1,$2,$3,$4,$5,$6,$7,$8,$9) result", [
      record.id,
      record.locale,
      record.category,
      record.name,
      record.email,
      record.subject,
      record.body,
      issue,
      proof,
    ]);
  await assert.rejects(() => deliver(contact, "0".repeat(64)), {
    code: "42501",
  });
  assert.equal(await deliver(contact), true);
  assert.equal(await deliver(contact), true);
  assert.equal(await deliver({ ...contact, id: randomUUID() }), true);
  for (const subject of ["Synthetic two", "Synthetic three"])
    assert.equal(
      await deliver({ ...contact, id: randomUUID(), subject }),
      true,
    );
  await assert.rejects(
    () => deliver({ ...contact, id: randomUUID(), subject: "Synthetic four" }),
    { code: "54000" },
  );
  await assert.rejects(
    () => one("select count(*) result from app.contact_message"),
    { code: "42501" },
  );
  await as("authenticated", user, "aal2");
  assert.equal(
    await one(
      "select count(*)::int result from app.contact_message where email=$1",
      [contact.email],
    ),
    3,
  );
  const contactDetails = () =>
    one("select public.contact_detail($1) result", [contact.id]);
  const contactOperation = (action, category = null) =>
    one("select public.contact_manage($1,$2,$3) result", [
      contact.id,
      action,
      category,
    ]);
  assert.equal((await contactDetails()).body, contact.body);
  await as("authenticated", user, "aal1");
  assert.equal(await contactDetails(), null);
  await assert.rejects(() => contactOperation("read"), { code: "42501" });
  await as("authenticated", user, "aal2");
  assert.equal(await contactOperation("read"), true);
  assert.equal(
    await contactOperation("categorize", "project_collaboration"),
    true,
  );
  assert.equal(await contactOperation("archive"), true);
  assert.equal((await contactDetails()).status, "archived");
  assert.equal(await contactOperation("restore"), true);
  assert.equal((await contactDetails()).status, "read");
  const replyId = randomUUID();
  const claimReply = (retry = false) =>
    one("select public.contact_reply_claim($1,$2,$3,$4,$5) result", [
      contact.id,
      replyId,
      "Synthetic reply — رد اختباري",
      "A controlled reply to the stored sender.",
      retry,
    ]);
  const replyHistory = () =>
    one("select public.contact_reply_history($1) result", [contact.id]);
  const finishReply = (attempt, status, valid = true) => {
    const proof = createHmac("sha256", Buffer.from(intakeKey, "hex"))
      .update(`contact.reply.v1:${replyId}:${attempt}:${status}:`)
      .digest("hex");
    return one("select public.contact_reply_finish($1,$2,$3,$4) result", [
      replyId,
      attempt,
      status,
      valid ? proof : "0".repeat(64),
    ]);
  };
  await as("authenticated", user, "aal1");
  assert.equal(await replyHistory(), null);
  await assert.rejects(() => claimReply(), { code: "42501" });
  await as("authenticated", user, "aal2");
  const firstReply = await claimReply();
  assert.equal(firstReply.to, contact.email);
  assert.equal(await claimReply(), null);
  assert.equal(
    await finishReply(firstReply.attempt, "delivered", false),
    false,
  );
  assert.equal(await finishReply(firstReply.attempt, "failed"), true);
  const retriedReply = await claimReply(true);
  assert.equal(retriedReply.body, firstReply.body);
  assert.notEqual(retriedReply.attempt, firstReply.attempt);
  assert.equal(await finishReply(firstReply.attempt, "delivered"), false);
  assert.equal(await finishReply(retriedReply.attempt, "delivered"), true);
  assert.equal((await contactDetails()).status, "replied");
  const workflow = (expected) =>
    one(
      "select public.contact_owner_workflow($1,$2,'high',$3,'2027-01-04') result",
      [contact.id, expected, "Synthetic owner note"],
    );
  const firstWorkflowRevision = (await contactDetails()).workflow_revision;
  await as("authenticated", user, "aal1");
  await assert.rejects(() => workflow(firstWorkflowRevision), {
    code: "42501",
  });
  await as("authenticated", user, "aal2");
  const nextWorkflowRevision = await workflow(firstWorkflowRevision);
  assert.notEqual(nextWorkflowRevision, firstWorkflowRevision);
  assert.equal(await workflow(firstWorkflowRevision), null);
  const workflowDetail = await contactDetails();
  assert.equal(workflowDetail.priority, "high");
  assert.equal(workflowDetail.follow_up_on, "2027-01-04");
  assert.equal(workflowDetail.internal_note, "Synthetic owner note");
  const contactFolder = (status) =>
    one("select public.contact_inbox('', '', $1) result", [status]);
  assert.ok(
    !(await contactFolder("")).some((message) => "internal_note" in message),
  );
  assert.equal(await contactOperation("spam"), true);
  assert.ok(
    !(await contactFolder("")).some((message) => message.id === contact.id),
  );
  assert.ok(
    (await contactFolder("spam")).some((message) => message.id === contact.id),
  );
  assert.equal(await contactOperation("restore"), true);
  assert.equal((await contactDetails()).status, "replied");
  assert.equal((await replyHistory())[0].attempts, 2);
  assert.equal((await replyHistory())[0].status, "delivered");
  assert.equal(await contactOperation("archive"), true);
  assert.equal(await contactOperation("restore"), true);
  assert.equal((await contactDetails()).status, "replied");
  await as("anon");
  await assert.rejects(
    () => one("select public.github_begin('synthetic-repo') result"),
    { code: "42501" },
  );
  await as("authenticated", user, "aal1");
  assert.equal(await one("select public.github_review_queue() result"), null);
  await assert.rejects(
    () => one("select public.github_begin('synthetic-repo') result"),
    { code: "42501" },
  );
  await as("postgres");
  const githubKey = randomUUID().replaceAll("-", "").repeat(2);
  await db.query(
    "insert into vault.decrypted_secrets values ('eng_bz_github_evidence_v1',$1)",
    [githubKey],
  );
  await as("authenticated", user, "aal2");
  const githubLease = await one(
    "select public.github_begin('Synthetic-Repo') result",
  );
  await assert.rejects(
    () => one("select public.github_begin('synthetic-repo') result"),
    { code: "54000" },
  );
  const githubEvidence = JSON.stringify({
    id: 42,
    name: "synthetic-repo",
    url: "https://github.com/Bashar-ALZURAIQI/synthetic-repo",
    archived: false,
  });
  const githubProof = (data) =>
    createHmac("sha256", Buffer.from(githubKey, "hex"))
      .update(data)
      .digest("hex");
  const githubFinish = (
    attempt,
    state,
    evidence,
    scheduled = false,
    valid = true,
  ) => {
    const domain = scheduled ? "github.schedule.finish.v1" : "github.finish.v1";
    const proof = githubProof(
      [domain, "synthetic-repo", attempt, state, 0, evidence ?? ""].join("\n"),
    );
    return one(
      "select public.github_attested_finish('synthetic-repo',$1,$2,$3,$4,null,$5) result",
      [attempt, state, valid ? proof : "0".repeat(64), evidence, scheduled],
    );
  };
  await assert.rejects(
    () =>
      githubFinish(
        githubLease.attempt,
        "fetched",
        githubEvidence,
        false,
        false,
      ),
    { code: "42501" },
  );
  await githubFinish(githubLease.attempt, "fetched", githubEvidence);
  const [stagedRepo] = await one("select public.github_review_queue() result");
  assert.equal(stagedRepo.decision, "pending");
  await one("select public.github_decide($1,'approved',$2) result", [
    stagedRepo.stage,
    item,
  ]);
  await assert.rejects(
    () =>
      one("select public.github_decide($1,'rejected') result", [
        stagedRepo.stage,
      ]),
    { code: "40001" },
  );
  assert.equal(
    (await one("select public.github_review_queue() result"))[0]
      .content_item_id,
    item,
  );
  assert.equal(
    await one("select public.github_configure('synthetic-repo',true,1) result"),
    true,
  );
  await as("anon");
  const publicGitHub = () =>
    one("select public.github_public_evidence('en',$1) result", [[item]]);
  assert.equal((await publicGitHub())[0].featured, true);
  const scheduleTime = Math.floor(Date.now() / 1000);
  const beginSync = (proof) =>
    one("select public.github_scheduled_begin($1,$2) result", [
      scheduleTime,
      proof,
    ]);
  await assert.rejects(() => beginSync("0".repeat(64)), { code: "42501" });
  const schedulerProof = githubProof(
    `github.schedule.begin.v1:${scheduleTime}`,
  );
  assert.deepEqual(await beginSync(schedulerProof), []);
  await as("postgres");
  await db.exec(
    "update app.github_repository set last_attempt=now()-interval '2 hours' where name='synthetic-repo'",
  );
  await as("anon");
  const [scheduled] = await beginSync(schedulerProof);
  assert.equal(scheduled.name, "synthetic-repo");
  assert.deepEqual(await beginSync(schedulerProof), []);
  await assert.rejects(
    () => githubFinish(scheduled.attempt, "fetched", githubEvidence),
    { code: "42501" },
  );
  assert.deepEqual(await publicGitHub(), []);
  await githubFinish(scheduled.attempt, "ineligible", null, true);
  assert.deepEqual(await publicGitHub(), []);
  await as("authenticated", user, "aal2");
  assert.equal(
    (await one("select public.github_review_queue() result"))[0].status,
    "ineligible",
  );
  const skill = randomUUID();
  await edit("create", skill, epoch, {
    id: skill,
    kind: "skill",
    slug: "portfolio-canonical-evidence",
  });
  const skillMetadata = {
    ...metadata,
    fields: {
      category: "Synthetic engineering",
      related_records: `${item},${item}`,
    },
  };
  await edit("save", skill, (await read(skill)).item.updated_at, {
    metadata: skillMetadata,
    translations: draft,
  });
  const skillEvidence = (locale) =>
    one(
      "select coalesce(jsonb_agg(title),'[]'::jsonb) result from public.portfolio_related_records($1,$2)",
      [[skill], locale],
    );
  await as("anon");
  assert.deepEqual(await skillEvidence("ar"), []);
  await as("authenticated", user, "aal2");
  for (const locale of ["en", "ar", "tr"]) {
    const pending = await read(skill);
    await edit("review", skill, pending.item.updated_at, {
      locale,
      revision: pending.revision,
    });
  }
  const reviewedSkill = await read(skill);
  await edit("publish", skill, reviewedSkill.item.updated_at, {
    revision: reviewedSkill.revision,
  });
  await edit("save", skill, (await read(skill)).item.updated_at, {
    metadata: {
      ...skillMetadata,
      fields: { category: "Synthetic engineering" },
    },
    translations: draft,
  });
  const selection = await one(
    "select public.portfolio_save('professional', $1::uuid[]) result",
    [[item]],
  );
  assert.match(selection, /^[0-9a-f-]{36}$/);
  await assert.rejects(
    () =>
      one("select public.portfolio_save('professional', $1::uuid[]) result", [
        [item],
      ]),
    { code: "40001" },
  );
  await assert.rejects(
    () =>
      one(
        "select public.portfolio_publish('professional',$1,$1,$2,$3,'public_download') result",
        [[item], selection, randomUUID()],
      ),
    { code: "22023" },
  );
  await as("authenticated", user, "aal1");
  await assert.rejects(
    () =>
      one("select public.portfolio_publish('professional',$1,$1,$2) result", [
        [item],
        selection,
      ]),
    { code: "42501" },
  );
  await as("authenticated", user, "aal2");
  assert.match(
    await one(
      "select public.portfolio_publish('professional',$1,$1,$2) result",
      [[item], selection],
    ),
    /^[a-f0-9-]{36}$/,
  );
  const academicDraft = await one(
    "select public.portfolio_prepare('academic',$1,$1) result",
    [[item]],
  );
  assert.match(academicDraft, /^[a-f0-9-]{36}$/);
  assert.equal(
    (
      await one("select public.portfolio_preview('academic',$1,'ar') result", [
        academicDraft,
      ])
    ).records[0].title,
    draft.ar.title,
  );
  assert.equal(
    await one(
      "select public.portfolio_preview('professional',$1,'ar') result",
      [academicDraft],
    ),
    null,
  );
  await as("authenticated", user, "aal1");
  assert.equal(
    await one("select public.portfolio_preview('academic',$1,'ar') result", [
      academicDraft,
    ]),
    null,
  );
  await assert.rejects(
    () =>
      one("select public.portfolio_activate('academic',$1) result", [
        academicDraft,
      ]),
    { code: "42501" },
  );
  await as("authenticated", user, "aal2");
  await as("anon");
  assert.deepEqual(await skillEvidence("ar"), [draft.ar.title]);
  assert.deepEqual(await skillEvidence("tr"), [draft.tr.title]);
  const audience = (name, locale = "tr") =>
    one("select public.portfolio_audience_records($1,$2) result", [
      name,
      locale,
    ]);
  assert.equal((await audience("professional"))[0].title, draft.tr.title);
  assert.equal((await audience("professional"))[0].featured, true);
  assert.equal(
    await one(
      "select public.portfolio_audience_cv('professional','tr') result",
    ),
    null,
  );
  assert.deepEqual(await audience("academic"), []);
  await as("authenticated", user, "aal2");
  const activatedAcademic = await one(
    "select public.portfolio_activate('academic',$1) result",
    [academicDraft],
  );
  assert.equal((await audience("academic"))[0].title, draft.tr.title);
  await one("select public.portfolio_save('academic','{}'::uuid[],$1) result", [
    activatedAcademic,
  ]);
  await as("anon");
  await assert.rejects(
    () =>
      one("select public.portfolio_save('academic', $1::uuid[]) result", [
        [item],
      ]),
    { code: "42501" },
  );
  assert.equal(
    await one(
      "select count(*)::int result from public.public_projects where id=$1",
      [item],
    ),
    3,
  );
  await as("authenticated", user, "aal2");
  const changed = structuredClone(draft);
  changed.en.title = "Unpublished update";
  await edit("save", item, live.item.updated_at, {
    metadata: { ...metadata, visibility: "private" },
    translations: changed,
  });
  const working = await read();
  assert.equal(working.live, 1);
  assert.equal(working.revision, 2);
  assert.equal(working.translations.en.review, null);
  await as("anon");
  assert.equal(
    await one(
      "select title result from public.public_projects where id=$1 and locale='en'",
      [item],
    ),
    draft.en.title,
  );
  await as("authenticated", user, "aal2");
  await edit("withdraw", item, working.item.updated_at);
  await as("anon");
  assert.ok(
    !(await search("tr", draft.tr.title)).some(
      (match) => match.item_id === item,
    ),
  );
  assert.deepEqual(await audience("professional"), []);
  assert.deepEqual(await skillEvidence("ar"), []);
  await as("authenticated", user, "aal2");
  await edit("archive", item, (await read()).item.updated_at);
  assert.equal((await read()).item.status, "archived");
  await edit("restore", item, (await read()).item.updated_at);
  await edit("restore_version", item, (await read()).item.updated_at, {
    revision: 1,
  });
  assert.equal((await read()).translations.en.title, draft.en.title);
  await as("anon");
  assert.equal(
    await one(
      "select count(*)::int result from public.public_projects where id=$1",
      [item],
    ),
    0,
  );
  await as("authenticated", user, "aal2");

  const milestone = randomUUID();
  await edit("create", milestone, epoch, {
    id: milestone,
    kind: "journey",
    slug: "portfolio-coarse-place",
  });
  for (const publicCity of [null, "İstanbul"]) {
    await edit("save", milestone, (await read(milestone)).item.updated_at, {
      metadata: {
        ...metadata,
        fields: {
          category: "milestone",
          location: "42 Synthetic Lane",
          public_city: publicCity,
          start_year: 2020,
          end_year: 2022,
        },
      },
      translations: draft,
    });
    for (const locale of ["en", "ar", "tr"]) {
      const pending = await read(milestone);
      await edit("review", milestone, pending.item.updated_at, {
        locale,
        revision: pending.revision,
      });
    }
    const ready = await read(milestone);
    await edit("publish", milestone, ready.item.updated_at, {
      revision: ready.revision,
    });
    assert.equal(
      (await read(milestone)).metadata.fields.location,
      "42 Synthetic Lane",
    );
    await as("anon");
    assert.equal(
      await one(
        "select location result from public.public_journey where id=$1 and locale='tr'",
        [milestone],
      ),
      publicCity,
    );
    await as("authenticated", user, "aal2");
  }

  const original = (await studio("appearance")).live;
  const candidate = structuredClone(appearance);
  candidate.layout.density = "compact";
  const saved = await applyStudio(
    "appearance",
    "save",
    original.id,
    original.id,
    candidate,
  );
  assert.equal((await studio("appearance")).live.id, original.id);
  await applyStudio("appearance", "publish", saved, original.id);
  assert.equal((await studio("appearance")).live.id, saved);
  await assert.rejects(
    () => applyStudio("appearance", "restore", original.id, original.id),
    { code: "40001" },
  );
  await applyStudio("appearance", "baseline", original.id, saved);
  assert.equal(
    (await studio("appearance")).live.config.layout.density,
    appearance.layout.density,
  );
  const seo = (await studio("seo")).live;
  const forbidden = structuredClone(seo.config);
  forbidden.redirects = [
    {
      sourcePath: "/old",
      targetPath: "/en/owner/admin",
      statusCode: 301,
      active: true,
    },
  ];
  await assert.rejects(
    () => applyStudio("seo", "save", seo.id, seo.id, forbidden),
    { code: "22023" },
  );
  const updated = structuredClone(seo.config);
  updated.routes[0].translations.tr.title = "Sentetik başlık";
  const seoDraft = await applyStudio("seo", "save", seo.id, seo.id, updated);
  await applyStudio("seo", "publish", seoDraft, seo.id);
  assert.equal(
    (await studio("seo")).live.config.indexingPolicy.allowIndexing,
    false,
  );
  await applyStudio("seo", "restore", seo.id, seoDraft);
  assert.equal(
    await one("select public.admin_set_maintenance(false,true) result"),
    true,
  );
  await assert.rejects(() => edit("archive", item, working.item.updated_at), {
    code: "55000",
  });
  assert.equal(
    await one("select public.owner_security_context() result"),
    "aal2",
  );
  assert.equal(
    await one("select public.admin_set_maintenance(true,false) result"),
    false,
  );
  const activity = await one("select public.admin_recent_activity() result");
  assert.ok(activity.some((entry) => entry.action === "content.publish"));
  assert.ok(
    activity.every((entry) => !("before" in entry) && !("after" in entry)),
  );
  const auditSearch = (query, entity, from, through, page = 1) =>
    one("select public.admin_audit_page($1,$2,$3,$4,$5) result", [
      query,
      entity,
      from,
      through,
      page,
    ]);
  const publishedAudit = activity.find(
    (entry) => entry.action === "content.publish",
  );
  const publishedDay = publishedAudit.created_at.slice(0, 10);
  const filteredAudit = await auditSearch(
    "CONTENT.PUBLISH",
    publishedAudit.entity_type,
    publishedDay,
    publishedDay,
  );
  assert.ok(filteredAudit.entities.includes(publishedAudit.entity_type));
  assert.ok(
    filteredAudit.events.some((entry) => entry.id === publishedAudit.id),
  );
  assert.ok(
    filteredAudit.events.every(
      (entry) => !("before" in entry) && !("after" in entry),
    ),
  );
  assert.equal((await auditSearch("%", null, null, null)).total, 0);
  const lastAuditPage = await auditSearch(null, null, null, null, 500);
  assert.ok(lastAuditPage.total > 20);
  assert.equal(lastAuditPage.page, Math.ceil(lastAuditPage.total / 20));
  assert.ok(lastAuditPage.events.length <= 20);
  await as("anon");
  await assert.rejects(() => auditSearch(null, null, null, null), {
    code: "42501",
  });
  await as("authenticated", user, "aal1");
  assert.equal(await auditSearch(null, null, null, null), null);
  await as("authenticated", stranger, "aal2");
  assert.equal(await auditSearch(null, null, null, null), null);
  await as("authenticated", user, "aal2");
  const cvRecord = randomUUID();
  await edit("create", cvRecord, epoch, {
    id: cvRecord,
    kind: "project",
    slug: "cv-reviewed-fixture",
  });
  await edit("save", cvRecord, (await read(cvRecord)).item.updated_at, {
    metadata: { ...metadata, visibility: "private" },
    translations: draft,
  });
  const ready = await read(cvRecord);
  await edit("review", cvRecord, ready.item.updated_at, {
    locale: "en",
    revision: ready.revision,
  });
  const catalog = await one("select public.cv_content_choices('tr') result");
  assert.equal(catalog.records.find(({ id }) => id === cvRecord).title, null);
  const cv = await one(
    "select public.cv_change_profile('create',null,null,$1) result",
    [
      {
        name: "Synthetic CV",
        target: "Synthetic target",
        locale: "tr",
        template: "ats",
        config: { summary: "Örnek özet", recordIds: [cvRecord] },
      },
    ],
  );
  const readCv = () => one("select public.cv_profile_detail($1) result", [cv]);
  const draftCv = await readCv();
  await assert.rejects(
    () =>
      one("select public.cv_approve($1,$2) result", [
        cv,
        draftCv.profile.updated_at,
      ]),
    { code: "22023" },
  );
  const manual = {
    locale: "tr",
    title: "Örnek proje",
    summary: "İncelenmiş açıklama",
    reviewed: true,
  };
  await one("select public.cv_change_profile('save',$1,$2,$3) result", [
    cv,
    draftCv.profile.updated_at,
    {
      name: "Synthetic CV",
      target: "Synthetic target",
      locale: "tr",
      template: "ats",
      config: {
        summary: "Örnek özet",
        recordIds: [cvRecord],
        manualRecords: { [cvRecord]: manual },
      },
    },
  ]);
  const version = await one("select public.cv_approve($1,$2) result", [
    cv,
    (await readCv()).profile.updated_at,
  ]);
  assert.equal((await readCv()).versions[0].id, version);
  assert.equal(
    (await readCv()).versions[0].snapshot.records[0].title,
    manual.title,
  );
  assert.equal((await readCv()).versions[0].snapshot.records[0].cvManual, true);
  const credential = randomUUID();
  await edit("create", credential, epoch, {
    id: credential,
    kind: "credential",
    slug: "portfolio-credential-identifier",
  });
  const credentialTranslations = Object.fromEntries(
    Object.entries(draft).map(([language, text]) => [
      language,
      { ...text, title: `Synthetic credential ${language}` },
    ]),
  );
  for (const optIn of [false, true]) {
    await edit("save", credential, (await read(credential)).item.updated_at, {
      metadata: {
        ...metadata,
        fields: {
          category: "training",
          issuer: "Synthetic issuer",
          credential_id: "EXAMPLE-001",
          identifier_public: optIn,
        },
      },
      translations: credentialTranslations,
    });
    for (const locale of ["en", "ar", "tr"]) {
      const pending = await read(credential);
      await edit("review", credential, pending.item.updated_at, {
        locale,
        revision: pending.revision,
      });
    }
    const readyCredential = await read(credential);
    await edit("publish", credential, readyCredential.item.updated_at, {
      revision: readyCredential.revision,
    });
    await as("anon");
    assert.equal(
      await one(
        "select credential_id result from public.public_credentials where id=$1 and locale='tr'",
        [credential],
      ),
      optIn ? "EXAMPLE-001" : null,
    );
    await as("authenticated", user, "aal2");
  }
  const changedSource = structuredClone(draft);
  changedSource.en.title = "Changed canonical project name";
  await edit("save", cvRecord, (await read(cvRecord)).item.updated_at, {
    metadata: { ...metadata, visibility: "private" },
    translations: changedSource,
  });
  assert.equal(
    (await readCv()).versions[0].snapshot.records[0].title,
    manual.title,
  );
  assert.equal(
    (await readCv()).versions[0].snapshot.config.summary,
    "Örnek özet",
  );
  await assert.rejects(
    () =>
      db.query("update app.cv_version set snapshot='{}' where id=$1", [
        version,
      ]),
    { code: "42501" },
  );
  await as("postgres");
  const organization = randomUUID();
  const linkedEducation = randomUUID();
  await db.query(
    "insert into app.organization(id,slug,name,kind) values ($1,'linked-fixture','Synthetic institution','university')",
    [organization],
  );
  await db.query(
    "insert into app.content_item(id,kind,slug) values ($1,'education','linked-fixture')",
    [linkedEducation],
  );
  await db.query(
    "insert into app.education(content_item_id,institution,organization_id) values ($1,'Synthetic institution',$2)",
    [linkedEducation, organization],
  );
  await db.query(
    "insert into app.editorial_draft(content_item_id,metadata) values ($1,$2)",
    [linkedEducation, { fields: { organization_id: null } }],
  );
  const linked = () =>
    one("select public.admin_organization_relationships($1,'tr') result", [
      organization,
    ]);
  await as("authenticated", user, "aal1");
  assert.equal(await linked(), null);
  await as("authenticated", user, "aal2");
  assert.deepEqual((await linked()).records, [
    {
      id: linkedEducation,
      kind: "education",
      status: "draft",
      slug: "linked-fixture",
      title: null,
      canonical: true,
      draft: false,
    },
  ]);
  await as("postgres");
  await db.query("delete from auth.sessions where id=$1", [session]);
  await as("authenticated", user, "aal2");
  assert.equal(await read(), null);
  assert.equal(await readCv(), null);
  assert.equal(await studio("seo"), null);
  assert.equal(await auditSearch(null, null, null, null), null);
  assert.equal(await linked(), null);
  await assert.rejects(() => edit("archive", item, epoch), { code: "42501" });
  console.log(
    "Admin SQL verified AAL2, revocation, private drafts, reviewed EN/AR/TR publication, conflict checks, withdrawal, archive, restore, studio versioning, redirects, audit and maintenance.",
  );
} finally {
  await db.close();
}
import { signInquiry } from "../src/lib/integrations/contact.ts";

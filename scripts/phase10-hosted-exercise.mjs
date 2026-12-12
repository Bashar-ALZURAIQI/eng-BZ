import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { signInquiry } from "../src/lib/integrations/contact.ts";
import {
  attestGitHubFetch,
  githubProof,
} from "../src/lib/integrations/github-sync.ts";

export async function exerciseHostedGitHub({ owner, anonymous, sql, checked }) {
  const name = `synthetic-${randomUUID()}`;
  const upstream = randomUUID().replaceAll("-", "");
  const remoteId = Number.parseInt(upstream.slice(0, 12), 16) + 1;
  const [secret] = sql(
    "Create disposable hosted GitHub attestation key",
    `with generated as materialized (select encode(extensions.gen_random_bytes(32),'hex') as value)
     select vault.create_secret(value,'eng_bz_github_evidence_v1') as id, value from generated;`,
  );
  assert.match(secret.id, /^[a-f0-9-]{36}$/);
  try {
    assert.match(secret.value, /^[a-f0-9]{64}$/);
    const manual = checked(
      await owner.rpc("github_begin", { p_name: name.toUpperCase() }),
      "Claim hosted GitHub import",
    );
    const adapter = {
      inspect: async () => ({
        status: "fetched",
        evidence: {
          id: remoteId,
          name,
          url: `https://github.com/Bashar-ALZURAIQI/${name}`,
          archived: false,
        },
      }),
    };
    const proof = await attestGitHubFetch(
      { name, attempt: manual.attempt },
      secret.value,
      false,
      adapter,
    );
    assert.ok(
      (
        await owner.rpc("github_attested_finish", {
          ...proof,
          p_proof: "0".repeat(64),
        })
      ).error,
    );
    checked(
      await owner.rpc("github_attested_finish", proof),
      "Finish attested hosted import",
    );
    const queue = checked(
      await owner.rpc("github_review_queue"),
      "Read protected hosted Github queue",
    );
    const staged = queue.find((row) => row.name === name);
    assert.equal(staged.decision, "pending");
    checked(
      await owner.rpc("github_decide", {
        p_stage: staged.stage,
        p_decision: "approved",
      }),
      "Explicitly approve hosted evidence",
    );
    assert.equal(
      checked(
        await owner.rpc("github_configure", {
          p_name: name,
          p_featured: false,
          p_hours: 1,
        }),
        "Configure eligible hosted repository",
      ),
      true,
    );
    assert.ok((await anonymous.rpc("github_review_queue")).error);
    const issued = Math.floor(Date.now() / 1000);
    const claim = { p_issued: issued, p_proof: "0".repeat(64) };
    assert.ok((await anonymous.rpc("github_scheduled_begin", claim)).error);
    claim.p_proof = githubProof(
      secret.value,
      `github.schedule.begin.v1:${issued}`,
    );
    assert.deepEqual(
      checked(
        await anonymous.rpc("github_scheduled_begin", claim),
        "Respect configured hosted interval",
      ),
      [],
    );
    console.log(
      "Hosted GitHub verified case normalization, protected review, attested evidence and signed scheduler admission.",
    );
  } finally {
    sql(
      "Remove only hosted GitHub fixtures",
      `begin;
      delete from app.github_repository where name='${name}';
      delete from app.audit_event where entity_id in (select id from app.import_staging_record where source_ref='github:${remoteId}');
      delete from app.import_batch where source='github' and id in (
        select batch_id from app.import_staging_record where source_ref='github:${remoteId}' and payload->>'name'='${name}'
      );
      delete from vault.secrets where id='${secret.id}';
      commit;`,
    );
    const [residue] = sql(
      "Verify hosted GitHub fixture cleanup",
      `
      select (select count(*) from app.github_repository where name='${name}')::integer as repositories,
      (select count(*) from app.import_staging_record where source_ref='github:${remoteId}' and payload->>'name'='${name}')::integer as stages,
      (select count(*) from vault.secrets where id='${secret.id}')::integer as keys;`,
      { readOnly: true },
    );
    assert.deepEqual(residue, { repositories: 0, stages: 0, keys: 0 });
  }
}

export async function exerciseHostedCard({
  owner,
  anonymous,
  profile,
  sql,
  checked,
}) {
  const read = (client, id) =>
    client.rpc("business_card_read", {
      p_locale: "tr",
      ...(id ? { p_preview: id } : {}),
    });
  let id;
  try {
    id = checked(
      await owner.rpc("business_card_change", {
        p_action: "save",
        p_profile: profile,
        p_config: {
          variant: "compact",
          order: ["title"],
          portrait: false,
          portfolio: false,
          links: false,
          email: false,
          phone: null,
          translations: {
            en: { title: "Synthetic title" },
            ar: { title: "عنوان اختباري" },
            tr: { title: "Sentetik unvan" },
          },
        },
      }),
      "Create hosted card draft",
    );
    assert.match(id, /^[a-f0-9-]{36}$/);
    assert.equal(
      checked(await read(anonymous, id), "Hidden hosted card preview"),
      null,
    );
    assert.equal(
      checked(await read(owner, id), "Protected hosted card preview").fields
        .title,
      "Sentetik unvan",
    );
    checked(
      await owner.rpc("business_card_change", {
        p_action: "publish",
        p_id: id,
      }),
      "Publish hosted card",
    );
    const live = checked(await read(anonymous), "Read live hosted card");
    assert.equal(live.fields.title, "Sentetik unvan");
    assert.equal(live.email, null);
    assert.equal(live.phone, null);
    checked(
      await owner.rpc("business_card_change", {
        p_action: "withdraw",
        p_expected: id,
      }),
      "Withdraw hosted card",
    );
    assert.equal(checked(await read(anonymous), "Withdrawn hosted card"), null);
    console.log(
      "Hosted card verified protected preview, exact-locale publication, field omission and withdrawal.",
    );
  } finally {
    if (id && /^[a-f0-9-]{36}$/.test(id)) {
      sql(
        "Remove only hosted card fixture",
        `begin;
        delete from app.audit_event where entity_id='${id}' and entity_type='business_card_revision';
        delete from app.business_card_revision where id='${id}' and profile_id='${profile}';
        commit;`,
      );
    }
  }
}

export async function exerciseHostedContact({
  owner,
  unrelated,
  anonymous,
  sql,
  checked,
}) {
  const contact = {
    id: randomUUID(),
    locale: "tr",
    category: "research",
    name: "Sentetik sınama",
    email: "synthetic-hosted@example.invalid",
    subject: "Sentetik başvuru",
    body: "Synthetic hosted input",
  };
  const reply = randomUUID();
  const bursts = Array.from({ length: 5 }, () => randomUUID());
  const rateFixtures = Array.from({ length: 31 }, () => randomUUID());
  const fixtureMessages = [contact.id, ...bursts]
    .map((id) => `'${id}'`)
    .join(",");
  const fixtureReceipts = [
    fixtureMessages,
    ...rateFixtures.map((id) => `'${id}'`),
  ].join(",");
  const [secret] = sql(
    "Create disposable hosted contact key",
    `with generated as materialized (select encode(extensions.gen_random_bytes(32),'hex') as value)
      select vault.create_secret(value,'eng_bz_contact_intake_v1') as id, value from generated;`,
  );
  assert.match(secret.id, /^[a-f0-9-]{36}$/);
  try {
    assert.match(secret.value, /^[a-f0-9]{64}$/);
    const issued = Math.floor(Date.now() / 1000);
    const input = {
      p_id: contact.id,
      p_locale: contact.locale,
      p_category: contact.category,
      p_name: contact.name,
      p_email: contact.email,
      p_subject: contact.subject,
      p_body: contact.body,
      p_issued: issued,
    };
    assert.ok(
      (
        await anonymous.rpc("contact_accept", {
          ...input,
          p_proof: "0".repeat(64),
        })
      ).error,
    );
    const valid = {
      ...input,
      p_proof: signInquiry(secret.value, contact, issued),
    };
    const concurrent = await Promise.all([
      anonymous.rpc("contact_accept", valid),
      anonymous.rpc("contact_accept", valid),
    ]);
    for (const result of concurrent)
      assert.equal(checked(result, "Concurrent hosted inquiry"), true);
    const send = (id, index, email = contact.email) => {
      const message = {
        ...contact,
        id,
        email,
        subject: `Rate-control fixture ${index}`,
      };
      return anonymous.rpc("contact_accept", {
        ...input,
        p_id: id,
        p_email: email,
        p_subject: message.subject,
        p_proof: signInquiry(secret.value, message, issued),
      });
    };
    const senderBurst = await Promise.all(
      bursts.slice(0, 3).map((id, index) => send(id, index)),
    );
    assert.equal(
      senderBurst.filter(({ data, error }) => data === true && !error).length,
      2,
    );
    assert.equal(
      senderBurst.filter(({ error }) => error?.code === "54000").length,
      1,
    );
    sql(
      "Prepare isolated global rate-control receipts",
      `
      insert into app.contact_receipt(request_id,sender_key,fingerprint)
      select id,encode(extensions.gen_random_bytes(32),'hex'),encode(extensions.gen_random_bytes(32),'hex')
      from unnest(array[${rateFixtures.map((id) => `'${id}'`).join(",")}]::uuid[]) as ids(id);`,
    );
    const globalBurst = await Promise.all(
      bursts
        .slice(3)
        .map((id, index) =>
          send(id, index, `synthetic-rate-${index}@example.invalid`),
        ),
    );
    assert.equal(
      globalBurst.filter(({ data, error }) => data === true && !error).length,
      1,
    );
    assert.equal(
      globalBurst.filter(({ error }) => error?.code === "54000").length,
      1,
    );
    assert.ok(
      (await anonymous.rpc("contact_detail", { p_id: contact.id })).error,
    );
    assert.equal(
      checked(
        await unrelated.rpc("contact_detail", { p_id: contact.id }),
        "Unrelated hosted inbox denial",
      ),
      null,
    );
    assert.match(
      checked(
        await owner.rpc("contact_detail", { p_id: contact.id }),
        "Read hosted inquiry",
      ).body,
      /Synthetic hosted input/,
    );
    const claimed = checked(
      await owner.rpc("contact_reply_claim", {
        p_message: contact.id,
        p_id: reply,
        p_subject: "Synthetic hosted reply",
        p_body: "Controlled synthetic response",
      }),
      "Claim hosted synthetic reply",
    );
    assert.equal(claimed.to, contact.email);
    const outcome = {
      p_id: reply,
      p_attempt: claimed.attempt,
      p_status: "delivered",
    };
    assert.equal(
      checked(
        await owner.rpc("contact_reply_finish", {
          ...outcome,
          p_proof: "0".repeat(64),
        }),
        "Deny forged hosted delivery",
      ),
      false,
    );
    const proof = createHmac("sha256", Buffer.from(secret.value, "hex"))
      .update(`contact.reply.v1:${reply}:${claimed.attempt}:delivered:`)
      .digest("hex");
    assert.equal(
      checked(
        await owner.rpc("contact_reply_finish", { ...outcome, p_proof: proof }),
        "Record synthetic hosted reply result",
      ),
      true,
    );
    console.log(
      "Hosted contact verified concurrent duplicate suppression, sender/global rate limits, anonymous/unrelated denial, controlled reply and signed-result enforcement.",
    );
  } finally {
    sql(
      "Remove only hosted contact fixtures",
      `begin;
      delete from app.audit_event where entity_id in ('${reply}','${contact.id}');
      delete from app.contact_reply where id='${reply}' and message_id='${contact.id}';
      delete from app.contact_receipt where request_id in (${fixtureReceipts});
      delete from app.contact_message where id in (${fixtureMessages});
      delete from vault.secrets where id='${secret.id}';
      commit;`,
    );
    const [residue] = sql(
      "Verify hosted contact fixture cleanup",
      `
      select (select count(*) from app.contact_message where id in (${fixtureMessages}))::integer as messages,
      (select count(*) from app.contact_receipt where request_id in (${fixtureReceipts}))::integer as receipts,
      (select count(*) from app.contact_reply where id='${reply}')::integer as replies,
      (select count(*) from vault.secrets where id='${secret.id}')::integer as keys;`,
      { readOnly: true },
    );
    assert.deepEqual(residue, {
      messages: 0,
      receipts: 0,
      replies: 0,
      keys: 0,
    });
  }
}

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const epoch = "1970-01-01T00:00:00Z";

// Pass clients from an already validated isolated integration harness.
// Fixture identifiers are registered with the caller before any write.
export async function exerciseAdminData({
  owner,
  unrelated,
  anonymous,
  created,
  run,
  checked,
  attachments,
}) {
  const id = randomUUID();
  const credential = randomUUID();
  created.itemIds.push(id, credential);
  const slug = `phase06-project-${run}`;
  const translations = Object.fromEntries(
    ["en", "ar", "tr"].map((language) => [
      language,
      {
        title: `Fictional project ${language}`,
        summary: `Fictional summary ${language}`,
        body: { blocks: [] },
      },
    ]),
  );
  const metadata = {
    visibility: "public_view_only",
    sort: 42,
    featured: false,
    fields: {
      category: "web_platform",
      maturity: "in_progress",
      verification: "unverified",
    },
  };
  const edit = (client, action, item, expected, data = {}) =>
    client.rpc("admin_edit_record", {
      p_action: action,
      p_id: item,
      p_expected: expected,
      p_data: data,
    });
  const read = async (id) =>
    checked(
      await owner.rpc("admin_record", { p_id: id }),
      "load synthetic admin record",
    );
  const change = async (action, id, data = {}) => {
    const record = await read(id);
    return checked(
      await edit(owner, action, id, record.item.updated_at, data),
      action,
    );
  };

  assert.ok((await anonymous.rpc("admin_overview")).error);
  assert.equal(
    checked(await unrelated.rpc("admin_overview"), "unrelated admin denial"),
    null,
  );
  assert.ok(
    (await edit(unrelated, "create", id, epoch, { id, kind: "project", slug }))
      .error,
  );
  assert.ok(
    (await edit(anonymous, "create", id, epoch, { id, kind: "project", slug }))
      .error,
  );

  const project = { id, kind: "project", slug };
  let start;
  const barrier = new Promise((resolve) => {
    start = resolve;
  });
  const concurrentCreates = Array.from({ length: 8 }, async () => {
    await barrier;
    return edit(owner, "create", id, epoch, project);
  });
  start();
  const duplicate = await Promise.all(concurrentCreates);
  for (const response of duplicate)
    assert.equal(checked(response, "idempotent project creation"), id);
  const conflictingId = await edit(owner, "create", id, epoch, {
    ...project,
    slug: `${slug}-conflict`,
  });
  assert.equal(conflictingId.error?.code, "23505");
  const conflictingSlugId = randomUUID();
  created.itemIds.push(conflictingSlugId);
  const conflictingSlug = await edit(
    owner,
    "create",
    conflictingSlugId,
    epoch,
    {
      ...project,
      id: conflictingSlugId,
    },
  );
  assert.equal(conflictingSlug.error?.code, "23505");
  const readPublicAttachments = async () =>
    checked(
      await anonymous
        .from("public_content_attachments")
        .select("id,media_asset_id")
        .eq("content_item_id", id),
      "public editorial attachments",
    );
  if (attachments) {
    const { original, rendition } = attachments;
    metadata.attachments = [
      { id: original, access: "private" },
      { id: rendition, access: "public_view_only" },
    ];
    await assert.rejects(() =>
      change("save", id, {
        metadata: {
          ...metadata,
          attachments: [{ id: original, access: "public_view_only" }],
        },
        translations,
      }),
    );
  }
  const partial = structuredClone(translations);
  partial.tr.summary = "";
  await change("save", id, { metadata, translations: partial });
  const incomplete = await read(id);
  assert.equal(incomplete.translations.tr.complete, false);
  assert.ok(
    (
      await edit(owner, "publish", id, incomplete.item.updated_at, {
        revision: incomplete.revision,
      })
    ).error,
  );
  await change("save", id, { metadata, translations });
  if (attachments) assert.deepEqual(await readPublicAttachments(), []);
  for (const locale of ["en", "ar", "tr"])
    await change("review", id, { locale, revision: 1 });
  const ready = await read(id);
  const publish = () =>
    edit(owner, "publish", id, ready.item.updated_at, { revision: 1 });
  const attempts = await Promise.all([publish(), publish()]);
  assert.equal(
    attempts.filter(({ data, error }) => data === id && !error).length,
    1,
  );
  assert.equal(
    attempts.filter(({ error }) => error?.code === "40001").length,
    1,
  );
  console.log(
    "Live concurrent create replay was idempotent; exactly one competing publish committed.",
  );
  const projected = checked(
    await anonymous.from("public_projects").select("locale,title").eq("id", id),
    "published synthetic locale projection",
  );
  assert.equal(projected.length, 3);
  assert.ok(
    projected.every(
      ({ locale, title }) => title === translations[locale].title,
    ),
  );
  const next = structuredClone(translations);
  next.en.title = "Fictional draft edit";
  const liveAttachments = attachments ? await readPublicAttachments() : [];
  if (attachments) {
    assert.deepEqual(
      liveAttachments.map((entry) => entry.media_asset_id),
      [attachments.rendition],
    );
    assert.equal(
      (
        await anonymous.rpc("approved_attachment_path", {
          p_id: liveAttachments[0].id,
        })
      ).data?.length,
      1,
    );
    checked(
      await anonymous.storage
        .from("eng-bz-public-media")
        .download(attachments.path),
      "public rendition bytes",
    );
  }
  await change("save", id, {
    metadata: {
      ...metadata,
      visibility: "private",
      ...(attachments ? { attachments: [] } : {}),
    },
    translations: next,
  });
  const pending = await read(id);
  assert.equal(pending.revision, 2);
  assert.equal(pending.translations.en.review, null);
  assert.equal(
    checked(
      await anonymous
        .from("public_projects")
        .select("title")
        .eq("id", id)
        .eq("locale", "en")
        .single(),
      "live text survives pending edits",
    ).title,
    translations.en.title,
  );
  if (attachments)
    assert.deepEqual(await readPublicAttachments(), liveAttachments);
  await change("withdraw", id);
  if (attachments) {
    assert.deepEqual(await readPublicAttachments(), []);
    assert.deepEqual(
      (
        await anonymous.rpc("approved_attachment_path", {
          p_id: liveAttachments[0].id,
        })
      ).data,
      [],
    );
    assert.ok(
      (
        await anonymous.storage
          .from("eng-bz-public-media")
          .download(attachments.path)
      ).error,
    );
  }
  await change("archive", id);
  await change("restore", id);
  assert.equal((await read(id)).item.status, "draft");
  assert.deepEqual(
    checked(
      await anonymous.from("public_projects").select("id").eq("id", id),
      "withdrawal",
    ),
    [],
  );
  if (attachments) {
    await change("restore_version", id, { revision: 1 });
    const restoredDraft = await read(id);
    assert.deepEqual(restoredDraft.metadata.attachments, metadata.attachments);
    assert.deepEqual(await readPublicAttachments(), []);
    for (const locale of ["en", "ar", "tr"])
      await change("review", id, { locale, revision: restoredDraft.revision });
    await change("publish", id, { revision: restoredDraft.revision });
    const restoredLinks = await readPublicAttachments();
    assert.deepEqual(
      restoredLinks.map((entry) => entry.media_asset_id),
      [attachments.rendition],
    );
    assert.notEqual(restoredLinks[0].id, liveAttachments[0].id);
  }

  checked(
    await edit(owner, "create", credential, epoch, {
      id: credential,
      kind: "credential",
      slug: `phase06-credential-${run}`,
    }),
    "create credential",
  );
  await change("save", credential, {
    metadata: {
      visibility: "private",
      sort: 0,
      featured: false,
      fields: {
        category: "certification",
        issuer: "Fictional institute",
        issued_at: "2026-01-01",
        verification_url: "https://example.invalid/verify",
        verification: "unverified",
      },
    },
    translations,
  });
  for (const locale of ["en", "ar", "tr"])
    await change("review", credential, { locale, revision: 1 });
  await change("publish", credential, { revision: 1 });
  assert.deepEqual(
    checked(
      await anonymous
        .from("public_credentials")
        .select("id")
        .eq("id", credential),
      "private credential exclusion",
    ),
    [],
  );

  for (const [kind, ids] of [
    ["appearance", created.appearanceRevisionIds],
    ["seo", created.seoRevisionIds],
  ]) {
    const previous = checked(
      await owner.rpc("admin_studio_versions", { p_studio: kind }),
      `${kind} listing`,
    ).live;
    const config = structuredClone(previous.config);
    if (kind === "appearance")
      config.layout.density =
        config.layout.density === "compact" ? "comfortable" : "compact";
    else
      config.routes[0].translations.tr.description =
        "Kurgusal arama önizlemesi";
    const mutate = (action, source, live, input = null) =>
      owner.rpc("admin_studio_change", {
        p_studio: kind,
        p_action: action,
        p_source: source,
        p_live: live,
        p_config: input,
      });
    const draftId = checked(
      await mutate("save", previous.id, previous.id, config),
      `${kind} draft`,
    );
    ids.push(draftId);
    assert.equal(
      checked(
        await anonymous.from(`public_${kind}`).select("revision_id").single(),
        `${kind} draft isolation`,
      ).revision_id,
      previous.id,
    );
    checked(
      await mutate("publish", draftId, previous.id),
      `${kind} explicit publish`,
    );
    assert.deepEqual(
      checked(
        await anonymous.from(`public_${kind}`).select("config").single(),
        `${kind} public configuration`,
      ).config,
      config,
    );
    assert.ok((await mutate("restore", previous.id, previous.id)).error);
    const restored = checked(
      await mutate("restore", previous.id, draftId),
      `${kind} restore`,
    );
    ids.push(restored);
    assert.deepEqual(
      checked(
        await anonymous.from(`public_${kind}`).select("config").single(),
        `${kind} restored configuration`,
      ).config,
      previous.config,
    );
  }
  console.log(
    "Live admin Data API passed owner/anon/unrelated isolation, multilingual editing and review, project and private credential lifecycle, appearance and SEO draft isolation, publication and restoration.",
  );
}

export async function exerciseAdminPortrait({
  owner,
  anonymous,
  created,
  checked,
  original,
  derivative,
  path,
}) {
  const previous = checked(
    await owner.rpc("admin_studio_versions", { p_studio: "appearance" }),
    "appearance before portrait",
  ).live;
  const config = structuredClone(previous.config);
  config.portrait.appearance = "derivative";
  config.portrait.mediaId = derivative;
  config.portrait.altText = {
    en: "Fictional portrait",
    ar: "صورة وهمية",
    tr: "Kurgusal portre",
  };
  config.portrait.desktop.offset.x = 7;
  config.portrait.mobile.offset.y = 12;
  const mutate = (action, source, live, input = null) =>
    owner.rpc("admin_studio_change", {
      p_studio: "appearance",
      p_action: action,
      p_source: source,
      p_live: live,
      p_config: input,
    });
  const invalid = structuredClone(config);
  invalid.portrait.mediaId = original;
  assert.ok((await mutate("save", previous.id, previous.id, invalid)).error);
  const draft = checked(
    await mutate("save", previous.id, previous.id, config),
    "portrait draft",
  );
  created.appearanceRevisionIds.push(draft);
  assert.equal(
    checked(
      await anonymous.rpc("approved_image_path", { p_id: derivative }),
      "draft derivative private",
    ),
    null,
  );
  checked(await mutate("publish", draft, previous.id), "portrait publish");
  const publicPortrait = checked(
    await anonymous
      .from("public_portrait")
      .select("id,desktop_placement,mobile_placement")
      .eq("media_asset_id", derivative)
      .single(),
    "public portrait projection",
  );
  created.portraitRevisionIds.push(publicPortrait.id);
  assert.equal(publicPortrait.desktop_placement.offset.x, 7);
  assert.equal(publicPortrait.mobile_placement.offset.y, 12);
  assert.equal(
    checked(
      await anonymous.rpc("approved_image_path", { p_id: original }),
      "original stays private",
    ),
    null,
  );
  assert.equal(
    checked(
      await anonymous.rpc("approved_image_path", { p_id: derivative }),
      "live approved path",
    ),
    path,
  );
  checked(
    await anonymous.storage.from("eng-bz-public-media").download(path),
    "public derivative bytes",
  );
  const source = checked(
    await owner.rpc("admin_vault_details", { p_id: original }),
    "published portrait source details",
  );
  const rejectSource = () =>
    owner.rpc("admin_vault_review", {
      p_id: original,
      p_decision: "reject",
      p_expected_updated_at: source.asset.updatedAt,
    });
  assert.equal((await rejectSource()).error?.code, "55000");
  const restored = checked(
    await mutate("restore", previous.id, draft),
    "restore placeholder",
  );
  created.appearanceRevisionIds.push(restored);
  assert.equal(
    checked(
      await anonymous.rpc("approved_image_path", { p_id: derivative }),
      "withdrawn portrait denied",
    ),
    null,
  );
  checked(
    await owner.rpc("admin_set_maintenance", {
      p_before: false,
      p_enabled: true,
    }),
    "enable maintenance before Vault review",
  );
  try {
    assert.equal((await rejectSource()).error?.code, "55000");
    const rendition = checked(
      await owner.rpc("admin_vault_details", { p_id: derivative }),
      "private portrait rendition details",
    );
    const review = await owner.rpc("admin_vault_review", {
      p_id: derivative,
      p_decision: "reject",
      p_expected_updated_at: rendition.asset.updatedAt,
    });
    assert.equal(review.error?.code, "55000");
  } finally {
    checked(
      await owner.rpc("admin_set_maintenance", {
        p_before: true,
        p_enabled: false,
      }),
      "disable maintenance after Vault review",
    );
  }
  const rejected = checked(await rejectSource(), "unbound source rejection");
  assert.equal(rejected.validationState, "rejected");
  assert.equal(
    (await mutate("restore", draft, restored)).error?.code,
    "22023",
    "A rejected source cannot be restored through its old approved derivative",
  );
  console.log(
    "Live Portrait Studio passed draft isolation, independent desktop/mobile placement, public derivative delivery, private-original denial and placeholder restoration.",
  );
}

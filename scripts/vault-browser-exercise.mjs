import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { AxeBuilder } from "@axe-core/playwright";
import { expect } from "@playwright/test";
import sharp from "sharp";
import { themeStorageKey } from "../src/lib/theme.ts";

export async function exerciseVaultUpload({
  page,
  context,
  origin,
  ownerId,
  freshCode,
  screenshot,
  service,
  sql,
}) {
  const id = randomUUID();
  const derivativeId = sql(`select app.vault_derivative_id('${id}')`);
  assert.match(derivativeId, /^[0-9a-f-]{36}$/);
  const bucket = "eng-bz-portraits";
  const path = `${ownerId}/${id}.png`;
  const png = (background) =>
    sharp({ create: { width: 32, height: 32, channels: 4, background } })
      .png({ compressionLevel: 0 })
      .toBuffer();
  const original = await png("#33445588");
  const replacement = await png("#22334488");
  assert.equal(replacement.length, original.length);

  const post = (buffer) =>
    context.request.post(`${origin}/api/owner/vault`, {
      headers: {
        origin,
        "sec-fetch-site": "same-origin",
        "x-vault-upload-id": id,
      },
      multipart: {
        kind: "portrait",
        file: { name: "synthetic-vault.png", mimeType: "image/png", buffer },
      },
    });

  try {
    const corrupt = await post(original.subarray(0, 33));
    assert.equal(corrupt.status(), 415, "Reject the truncated PNG");

    const responses = await Promise.all([post(original), post(original)]);
    for (const response of responses) {
      assert.equal(
        response.status(),
        201,
        "Identical concurrent uploads succeed",
      );
      assert.deepEqual(await response.json(), { state: "uploaded", id });
    }
    assert.equal(
      (await post(replacement)).status(),
      409,
      "Reject different stored bytes",
    );
    assert.equal(
      (await post(original)).status(),
      201,
      "Retry the original after a conflict",
    );
    assert.equal(
      sql(`select checksum_sha256 from app.media_asset where id='${id}'`),
      createHash("sha256").update(original).digest("hex"),
    );

    const preview = await context.request.get(
      `${origin}/api/owner/vault/${id}/preview`,
    );
    assert.equal(preview.status(), 200);
    assert.equal(preview.headers()["content-type"], "image/webp");
    assert.match(preview.headers()["cache-control"], /private.*no-store/);
    const previewImage = await sharp(await preview.body()).metadata();
    assert.equal(previewImage.hasAlpha, true);

    const download = await context.request.get(
      `${origin}/api/owner/vault/${id}/download`,
    );
    assert.equal(download.status(), 200);
    assert.match(download.headers()["content-disposition"], /^attachment;/);
    assert.deepEqual(await download.body(), original);

    const locales = [
      {
        locale: "en",
        heading: "Private Vault",
        apply: "Apply",
        width: 1280,
        theme: "light",
      },
      {
        locale: "ar",
        heading: "الخزنة الخاصة",
        apply: "تطبيق",
        width: 390,
        theme: "dark",
      },
      {
        locale: "tr",
        heading: "Özel kasa",
        apply: "Uygula",
        width: 768,
        theme: "system",
      },
    ];
    for (const { locale, heading, apply, width, theme } of locales) {
      await page.setViewportSize({ width, height: 860 });
      await page.evaluate(
        ({ key, value }) => localStorage.setItem(key, value),
        { key: themeStorageKey, value: theme },
      );
      await page.goto(`${origin}/${locale}/owner/admin/vault`);
      await expect(
        page.getByRole("heading", { name: heading, exact: true }),
      ).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute(
        "dir",
        locale === "ar" ? "rtl" : "ltr",
      );
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.locator(".vault-usage")).toBeVisible();
      await page.locator('input[name="q"]').fill("synthetic-vault");
      await page.locator('select[name="kind"]').selectOption("portrait");
      await page.locator('select[name="sort"]').selectOption("name");
      await page.getByRole("button", { name: apply, exact: true }).click();
      await expect(page).toHaveURL(/q=synthetic-vault/);
      const file = page.getByRole("link", {
        name: "synthetic-vault.png",
        exact: true,
      });
      await expect(file).toBeVisible();
      assert.ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
        `Vault layout fits the viewport: ${locale}`,
      );
      const { violations } = await new AxeBuilder({ page })
        .include("main")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        violations.map(({ id }) => id),
        [],
        `Vault accessibility: ${locale}`,
      );
      await screenshot(page, `vault-${locale}-${theme}`);
      await file.click();
      await expect(
        page.getByRole("heading", { name: "synthetic-vault.png", exact: true }),
      ).toBeVisible();
      await expect
        .poll(() =>
          page
            .locator("img.vault-preview")
            .evaluate((image) => image.naturalWidth),
        )
        .toBe(32);
    }

    await page.goto(`${origin}/en/owner/admin/vault/${id}`);
    await page.getByLabel("Display file name").fill("synthetic-reviewed.png");
    await page.getByRole("button", { name: "Save name" }).click();
    await expect(
      page.getByRole("heading", { name: "synthetic-reviewed.png" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await page.getByRole("button", { name: "Confirm approval" }).click();
    await expect(
      page.getByRole("button", { name: "Approve", exact: true }),
    ).toBeDisabled();
    assert.equal(
      sql(
        `select status || ':' || visibility from app.media_asset where id='${id}'`,
      ),
      "approved:private",
    );
    await page.getByRole("button", { name: "Generate private WebP" }).click();
    await expect(
      page.getByRole("link", { name: "Download private derivative" }),
    ).toBeVisible();
    const rendition = await context.request.get(
      `${origin}/api/owner/vault/${derivativeId}/download`,
    );
    assert.equal(rendition.status(), 200);
    const derivativeBytes = await rendition.body();
    const derivativeInfo = await sharp(derivativeBytes).metadata();
    assert.equal(derivativeInfo.format, "webp");
    assert.equal(derivativeInfo.hasAlpha, true);
    assert.equal(derivativeInfo.exif, undefined);
    assert.equal(
      sql(
        `select checksum_sha256 from app.media_asset where id='${derivativeId}' and derivative_of='${id}' and status='draft' and visibility='private'`,
      ),
      createHash("sha256").update(derivativeBytes).digest("hex"),
    );
    assert.equal(
      (await fetch(`${origin}/api/media/${derivativeId}`)).status,
      404,
    );
    assert.deepEqual(
      await (
        await context.request.get(`${origin}/api/owner/vault/${id}/download`)
      ).body(),
      original,
    );
    await page.getByRole("link", { name: "Review private derivative" }).click();
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await page.getByRole("button", { name: "Confirm approval" }).click();
    await expect(
      page.getByRole("button", { name: "Approve", exact: true }),
    ).toBeDisabled();
    assert.equal(
      sql(
        `select status || ':' || visibility from app.media_asset where id='${derivativeId}'`,
      ),
      "approved:private",
    );
    assert.equal(
      (await fetch(`${origin}/api/media/${derivativeId}`)).status,
      404,
    );
    await exerciseGeneratedPortrait({
      page,
      context,
      origin,
      derivativeId,
      id,
      ownerId,
      sql,
    });
    const share = await exerciseRestrictedPortraitShare({
      page,
      context,
      origin,
      derivativeId,
      ownerId,
      sql,
    });
    await page.goto(`${origin}/en/owner/admin/vault/${id}`);
    await page.getByRole("button", { name: "Reject", exact: true }).click();
    await page.getByRole("button", { name: "Confirm rejection" }).click();
    await expect(
      page.getByRole("button", { name: "Reject", exact: true }),
    ).toBeDisabled();
    assert.equal(
      sql(
        `select status || ':' || visibility from app.media_asset where id='${id}'`,
      ),
      "draft:private",
    );
    assert.equal(
      (await share()).status(),
      404,
      "Rejecting the source denies restricted delivery",
    );
  } finally {
    const renditionPath = `${ownerId}/${derivativeId}.webp`;
    const removedDerivative = await service.storage
      .from("eng-bz-public-media")
      .remove([renditionPath]);
    assert.ok(
      !removedDerivative.error,
      "Remove the synthetic derivative Storage object",
    );
    const removed = await service.storage.from(bucket).remove([path]);
    assert.ok(!removed.error, "Remove the synthetic Storage object");
    sql(
      `begin;
      delete from app.audit_event where entity_id in (
        select link.id from app.share_link link join app.document doc on doc.id=link.document_id where doc.media_asset_id='${derivativeId}'
      ) or entity_id in ('${id}','${derivativeId}');
      delete from app.document where media_asset_id='${derivativeId}';
      delete from app.media_asset where id='${derivativeId}';
      delete from app.media_asset where id='${id}';
      commit;`,
    );
    assert.equal(
      sql(
        `select count(*) from storage.objects where bucket_id='eng-bz-public-media' and name='${renditionPath}'`,
      ),
      "0",
    );
    assert.equal(
      sql(
        `select count(*) from storage.objects where bucket_id='${bucket}' and name='${path}'`,
      ),
      "0",
    );
  }
  console.log(
    "Live AAL2 Vault upload, corrupt rejection, duplicate retries, byte integrity, private derivative generation, original download and cleanup passed.",
  );
  await exerciseDocumentRendition({
    page,
    context,
    origin,
    ownerId,
    service,
    sql,
  });
  await exercisePermanentDeletion({
    page,
    context,
    origin,
    ownerId,
    service,
    sql,
    freshCode,
  });
}

async function exercisePermanentDeletion({
  page,
  context,
  origin,
  ownerId,
  service,
  sql,
  freshCode,
}) {
  const id = randomUUID();
  const bucket = "eng-bz-originals";
  const path = `${ownerId}/${id}.pdf`;
  const vault = `${origin}/en/owner/admin/vault`;
  try {
    const upload = await context.request.post(`${origin}/api/owner/vault`, {
      headers: {
        origin,
        "sec-fetch-site": "same-origin",
        "x-vault-upload-id": id,
      },
      multipart: {
        kind: "document",
        file: {
          name: "synthetic-deletion.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("%PDF-1.7\n%Synthetic deletion\n%%EOF\n"),
        },
      },
    });
    assert.equal(upload.status(), 201);
    await page.goto(`${vault}/${id}`);
    await page
      .getByRole("button", { name: "Archive file", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Restore archived file" }),
    ).toBeVisible();
    await page
      .locator("summary")
      .filter({ hasText: "Permanently delete file" })
      .click();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await page.getByLabel("New authenticator code").fill(await freshCode());
    await page
      .getByRole("button", { name: "Permanently delete file", exact: true })
      .click();
    await expect(page).toHaveURL(vault);
    assert.equal(
      sql(`select count(*) from app.media_asset where id='${id}';`),
      "0",
    );
    assert.equal(
      sql(
        `select count(*) from storage.objects where bucket_id='${bucket}' and name='${path}';`,
      ),
      "0",
    );
    assert.equal(
      sql(
        `select count(*) from app.audit_event where entity_id='${id}' and action in ('vault.delete.stage','vault.delete.finish');`,
      ),
      "2",
    );
  } finally {
    await service.storage.from(bucket).remove([path]);
    sql(
      `delete from app.audit_event where entity_id='${id}'; delete from app.media_asset where id='${id}';`,
    );
  }
  console.log(
    "Chromium verified fresh MFA, staged deletion, audited completion and synthetic Storage cleanup.",
  );
}

async function exerciseDocumentRendition({
  page,
  context,
  origin,
  ownerId,
  service,
  sql,
}) {
  const id = randomUUID();
  const source = Buffer.from("%PDF-1.7\n%Synthetic original\n%%EOF\n");
  const prepared = Buffer.from(
    "%PDF-1.7\n%Synthetic prepared rendition\n%%EOF\n",
  );
  const assetUrl = (asset) => `${origin}/en/owner/admin/vault/${asset}`;
  const approve = async () => {
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await page.getByRole("button", { name: "Confirm approval" }).click();
    await expect(
      page.getByRole("button", { name: "Approve", exact: true }),
    ).toBeDisabled();
  };
  try {
    const upload = await context.request.post(`${origin}/api/owner/vault`, {
      headers: {
        origin,
        "sec-fetch-site": "same-origin",
        "x-vault-upload-id": id,
      },
      multipart: {
        kind: "document",
        file: {
          name: "synthetic-source.pdf",
          mimeType: "application/pdf",
          buffer: source,
        },
      },
    });
    assert.equal(upload.status(), 201);
    await page.goto(assetUrl(id));
    await page
      .getByRole("button", { name: "Archive file", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Restore archived file" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Restore archived file" }).click();
    await expect(
      page.getByRole("button", { name: "Archive file", exact: true }),
    ).toBeVisible();
    await approve();
    await page.getByLabel("Choose a PDF").setInputFiles({
      name: "synthetic-prepared.pdf",
      mimeType: "application/pdf",
      buffer: prepared,
    });
    await page
      .getByRole("button", { name: "Upload rendition", exact: true })
      .click();
    const link = page.getByRole("link", { name: /Awaiting review/ });
    await expect(link).toBeVisible();
    const renditionId = (await link.getAttribute("href"))?.split("/").at(-1);
    assert.match(renditionId ?? "", /^[0-9a-f-]{36}$/);
    await link.click();
    await approve();
    await page
      .getByLabel(
        "Allow downloads when this rendition is attached to a published revision.",
      )
      .check();
    await page
      .getByRole("button", { name: "Authorize public download" })
      .click();
    await expect(
      page.getByRole("button", { name: "Authorize public download" }),
    ).toHaveCount(0);
    const original = await context.request.get(
      `${origin}/api/owner/vault/${id}/download`,
    );
    assert.deepEqual(await original.body(), source);
    const rendition = await context.request.get(
      `${origin}/api/owner/vault/${renditionId}/download`,
    );
    assert.deepEqual(await rendition.body(), prepared);
    assert.equal(
      (await fetch(`${origin}/api/content-media/${renditionId}`)).status,
      404,
    );
  } finally {
    const files = JSON.parse(
      sql(
        `select coalesce(json_agg(json_build_object('id',id,'bucket',bucket,'path',object_path)), '[]'::json) from app.media_asset where id='${id}' or derivative_of='${id}';`,
      ),
    );
    for (const file of files) {
      assert.match(file.id, /^[0-9a-f-]{36}$/);
      await service.storage.from(file.bucket).remove([file.path]);
    }
    await service.storage
      .from("eng-bz-originals")
      .remove([`${ownerId}/${id}.pdf`]);
    sql(`begin; delete from app.audit_event where entity_id in (select id from app.media_asset where id='${id}' or derivative_of='${id}');
      delete from app.document where media_asset_id in (select id from app.media_asset where derivative_of='${id}');
      delete from app.media_asset where derivative_of='${id}'; delete from app.media_asset where id='${id}'; commit;`);
  }
  console.log(
    "Chromium verified PDF upload, archive/restore, prepared rendition review, public-download authorization and private bytes.",
  );
}

async function exerciseRestrictedPortraitShare({
  page,
  context,
  origin,
  derivativeId,
  ownerId,
  sql,
}) {
  const root = `${origin}/en/owner/admin/vault/${derivativeId}`;
  await page.goto(root);
  const sharing = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Restricted sharing" }) });
  await expect(
    sharing.getByRole("heading", { name: "Restricted sharing" }),
  ).toBeVisible();
  const create = async ({
    limit = "",
    recipient = "",
    access = "view",
  } = {}) => {
    const output = sharing.getByLabel("Copy this link now. It is shown once.");
    const previous = (await output.count()) ? await output.inputValue() : "";
    await sharing.getByLabel("Access", { exact: true }).selectOption(access);
    await sharing.getByLabel("Optional redemption limit").fill(limit);
    await sharing
      .getByLabel("Optional verified recipient account ID")
      .fill(recipient);
    await sharing.getByRole("button", { name: "Create link" }).click();
    await expect(output).toBeVisible();
    await expect
      .poll(async () => (await output.inputValue()) !== previous)
      .toBe(true);
    const url = new URL(await output.inputValue());
    assert.equal(url.origin, origin);
    assert.ok(/^[A-Za-z0-9_-]{43}$/.test(url.hash.slice(1)));
    return url;
  };
  const redeem = (client, url, access = "view") =>
    client.post(`${origin}/api/shared-media`, {
      headers: { origin, "sec-fetch-site": "same-origin" },
      data: { token: url.hash.slice(1), access },
    });
  const anonymous = await context.browser().newContext();
  try {
    const limited = await create({ limit: "1" });
    assert.equal(
      (await redeem(anonymous.request, limited, "download")).status(),
      404,
    );
    const results = await Promise.all([
      redeem(anonymous.request, limited),
      redeem(anonymous.request, limited),
    ]);
    assert.deepEqual(
      results.map((result) => result.status()).sort(),
      [200, 404],
    );

    const viewable = await create();
    const publicPage = await anonymous.newPage();
    const response = await publicPage.goto(viewable.href);
    assert.equal(response.headers()["referrer-policy"], "no-referrer");
    await publicPage.getByRole("button", { name: "View image" }).click();
    const image = publicPage.getByRole("img", { name: "Shared image" });
    await expect
      .poll(() => image.evaluate((element) => element.naturalWidth))
      .toBeGreaterThan(0);
    assert.equal(new URL(publicPage.url()).hash, "");
    await sharing.getByRole("button", { name: "Revoke link" }).first().click();
    await expect(sharing.getByText("Revoked", { exact: true })).toBeVisible();
    assert.equal((await redeem(anonymous.request, viewable)).status(), 404);

    const expired = await create({ access: "download" });
    assert.equal(
      (await redeem(anonymous.request, expired, "download")).status(),
      200,
    );
    const expiredHash = createHash("sha256")
      .update(expired.hash.slice(1))
      .digest("hex");
    sql(
      `update app.share_link set expires_at=now()-interval '1 second' where token_hash='${expiredHash}'`,
    );
    assert.equal(
      (await redeem(anonymous.request, expired, "download")).status(),
      404,
    );

    const bound = await create({ recipient: ownerId });
    assert.equal((await redeem(anonymous.request, bound)).status(), 404);
    assert.equal((await redeem(context.request, bound)).status(), 200);
    return () => redeem(context.request, bound);
  } finally {
    await anonymous.close();
  }
}
async function exerciseGeneratedPortrait({
  page,
  context,
  origin,
  derivativeId,
  id,
  ownerId,
  sql,
}) {
  const baseline = JSON.parse(
    sql(
      "select to_jsonb(publication)::text from app.appearance_publication publication where id=1",
    ),
  );
  const accountId = sql(
    `select id from app.owner_account where auth_user_id='${ownerId}'`,
  );
  assert.match(accountId, /^[a-f0-9-]{36}$/);
  const root = `${origin}/en/owner/admin/portrait`;
  const privatePath = `/api/owner/assets/${derivativeId}`;
  const publicPath = `/api/media/${derivativeId}`;
  const browser = await context.browser().newContext();
  const publicPage = await browser.newPage();
  const image = async (view, url, path) => {
    await view.goto(url);
    const element = view.locator(`img[src="${path}"]`);
    await expect(element).toBeVisible();
    await expect
      .poll(() => element.evaluate((img) => img.naturalWidth))
      .toBeGreaterThan(0);
    return element;
  };
  const assertPublicStatus = async (expected) => {
    assert.equal(
      (await browser.request.get(origin + publicPath)).status(),
      expected,
    );
    assert.equal(
      (await browser.request.get(`${origin}/api/media/${id}`)).status(),
      404,
    );
  };
  const draft = async (placement, location, audience) => {
    await page.goto(root);
    const form = page
      .locator("form")
      .filter({ has: page.locator('input[name="config"]') });
    await form
      .getByLabel("Portrait appearance", { exact: true })
      .selectOption("derivative");
    await form
      .getByLabel("Approved derivative", { exact: true })
      .selectOption(derivativeId);
    await form
      .getByLabel("Portrait placement", { exact: true })
      .selectOption(placement);
    await form
      .getByLabel(location === "home" ? "Homepage" : "About", { exact: true })
      .check();
    if (process.env.ENG_BZ_TEST_PORTFOLIO === "true") {
      await form
        .getByLabel("Professional profile", { exact: true })
        .setChecked(audience === "professional");
      await form
        .getByLabel("Academic profile", { exact: true })
        .setChecked(audience === "academic");
      if (audience) {
        for (const [field, value] of Object.entries({
          "crop-x": "0",
          "crop-y": "0",
          "crop-width": "80",
          "crop-height": "100",
          "desktop-focalPoint-x": "36",
          "mobile-focalPoint-x": "64",
        })) {
          await form.locator(`#studio-field-portrait-${field}`).fill(value);
        }
      }
    }
    for (const [language, label] of Object.entries({
      en: "Synthetic portrait",
      ar: "صورة اختبارية",
      tr: "Deneme portresi",
    })) {
      await form
        .locator(`#studio-field-portrait-altText-${language}`)
        .fill(label);
    }
    await form
      .getByRole("button", { name: "Save as draft", exact: true })
      .click();
    await expect(page).toHaveURL(/portrait\?revision=/);
    const revision = new URL(page.url()).searchParams.get("revision");
    await image(
      page,
      `${origin}/owner-preview/en/${location}/${revision}`,
      privatePath,
    );
    return revision;
  };
  const restore = async (revision) => {
    await page.goto(root);
    const live = page.locator('input[name="live"]').first();
    const previous = await live.inputValue();
    const restorePanel = page.locator("details").filter({
      has: page.locator(`input[name="source"][value="${revision}"]`),
    });
    await restorePanel.locator("summary").click();
    await restorePanel
      .getByRole("button", { name: "Confirm restore and publish" })
      .click();
    await expect(live).not.toHaveValue(previous);
  };

  const publish = async (revision) => {
    await page.goto(`${root}?revision=${revision}`);
    await page
      .getByRole("button", { name: "Publish this draft", exact: true })
      .click();
    await expect(page).toHaveURL(root);
  };

  const hide = async (audience) => {
    await publicPage.goto(`${origin}/tr/${audience}`);
    await expect(publicPage.locator(`img[src="${publicPath}"]`)).toHaveCount(0);
  };

  try {
    if (process.env.ENG_BZ_TEST_PORTFOLIO === "true") {
      for (const audience of ["professional", "academic"]) {
        const other = audience === "professional" ? "academic" : "professional";
        const revision = await draft("hero", "home", audience);
        const preview = await image(
          page,
          `${origin}/owner-preview/ar/${audience}/${revision}`,
          privatePath,
        );
        await expect(preview).toHaveAttribute("alt", "صورة اختبارية");
        await hide(audience);
        await publish(revision);
        await assertPublicStatus(200);
        await hide(other);
        const url = `${origin}/tr/${audience}`;
        await publicPage.setViewportSize({ width: 1200, height: 900 });
        const portrait = await image(publicPage, url, publicPath);
        await expect(portrait).toHaveAttribute("alt", "Deneme portresi");
        await expect(portrait).toHaveCSS("object-position", /^36% /);
        await expect(portrait).toHaveCSS("clip-path", /20%/);
        await publicPage.setViewportSize({ width: 390, height: 844 });
        await expect(portrait).toHaveCSS("object-position", /^64% /);
        await restore(baseline.revision_id);
        await assertPublicStatus(404);
        await hide(audience);
        await restore(revision);
        await image(publicPage, url, publicPath);
        await hide(other);
        await restore(baseline.revision_id);
        await assertPublicStatus(404);
      }
    }
    const homeDraft = await draft("hero", "home");
    await draft("about", "about");
    await assertPublicStatus(404);

    await publish(homeDraft);
    await assertPublicStatus(200);
    await image(publicPage, `${origin}/en`, publicPath);

    await restore(baseline.revision_id);
    await assertPublicStatus(404);
    await restore(homeDraft);
    await assertPublicStatus(200);
    await image(publicPage, `${origin}/en`, publicPath);
    await restore(baseline.revision_id);
    await assertPublicStatus(404);
    await publicPage.goto(`${origin}/en`);
    await expect(publicPage.locator("main.home .hero-visual")).toBeVisible();
    await expect(publicPage.locator(`img[src="${publicPath}"]`)).toHaveCount(0);
  } finally {
    await browser.close();
    const publisher = baseline.published_by
      ? `'${baseline.published_by}'`
      : "null";
    const publishedAt = baseline.published_at
      ? `'${new Date(baseline.published_at).toISOString()}'`
      : "null";
    sql(`begin;
      update app.appearance_revision set status='published' where id='${baseline.revision_id}';
      update app.appearance_publication set revision_id='${baseline.revision_id}', published_by=${publisher}, published_at=${publishedAt} where id=1;
      delete from app.audit_event where entity_id in (
        select id from app.appearance_revision where created_by='${accountId}'
        union select id from app.portrait_revision where derivative_media_asset_id='${derivativeId}'
      );
      delete from app.portrait_revision where derivative_media_asset_id='${derivativeId}';
      delete from app.appearance_revision where created_by='${accountId}';
      commit;`);
  }
}

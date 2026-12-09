import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { AxeBuilder } from "@axe-core/playwright";
import { expect } from "@playwright/test";

export async function exerciseAdminBrowser({
  page,
  context,
  origin,
  screenshot,
  records,
  studioRevisionIds,
  setStage,
}) {
  const root = `${origin}/en/owner/admin`;
  const slug = `phase06-browser-${randomUUID()}`;
  await page.goto(`${origin}/admin`);
  await expect(page).toHaveURL(root);
  await expect(
    page.getByRole("heading", { name: "Command Center" }),
  ).toBeVisible();
  await expect(page.getByText("Total records", { exact: true })).toBeVisible();
  await screenshot(page, "en-admin-overview");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/ar/owner/admin`);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("searchbox", { name: "ابحث عن وحدة" }),
  ).toBeFocused();
  assert.ok(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  );
  const accessibility = await new AxeBuilder({ page })
    .include(".admin-workspace")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    accessibility.violations.map(({ id }) => id),
    [],
  );
  await screenshot(page, "ar-admin-overview");
  setStage("create canonical project from admin form");
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto(`${root}/content?create=1`);
  records.push(await page.locator('form input[name="id"]').inputValue());
  await page.getByLabel("URL identifier").fill(slug);
  await page.getByRole("button", { name: "Create draft", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/content/${records.at(-1)}$`));
  const file = `${root}/content/${records.at(-1)}`;

  setStage("edit and save an incomplete English draft");
  await page
    .getByLabel("Title", { exact: true })
    .fill("Fictional engineering project");
  await page
    .getByLabel("Summary", { exact: true })
    .fill("Fictional project overview");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page).toHaveURL(`${file}?saved=save`);
  await expect(page.getByRole("button", { name: /Türkçe.*○/ })).toBeVisible();
  setStage("manually save Arabic and Turkish versions, then preview");
  await page.getByRole("button", { name: /العربية/ }).click();
  await page.getByLabel("العنوان", { exact: true }).fill("مشروع هندسي وهمي");
  await page.getByLabel("الملخص", { exact: true }).fill("ملخص لأغراض الاختبار");
  await page.getByRole("button", { name: /Türkçe/ }).click();
  await page
    .getByLabel("Başlık", { exact: true })
    .fill("Kurgusal mühendislik projesi");
  await page
    .getByLabel("Özet", { exact: true })
    .fill("Yalnızca test için kurgusal içerik");
  await page.getByText("Shared fields", { exact: true }).click();
  await page
    .getByLabel("Visibility on publication")
    .selectOption("public_view_only");
  await page.getByLabel("Featured", { exact: true }).check();
  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().startsWith(file),
    ),
    page.getByRole("button", { name: "Save draft", exact: true }).click(),
  ]);
  await page.goto(file);
  await expect(page.getByRole("button", { name: /Türkçe.*✓/ })).toBeVisible();
  await page.getByRole("button", { name: /English/ }).click();
  setStage("preview persisted English draft");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(
    page
      .locator("article")
      .getByText("Fictional engineering project", { exact: true }),
  ).toBeVisible();
  await screenshot(page, "en-admin-editor");
  setStage("review and publish all three versions");
  for (const language of [/English/, /العربية/, /Türkçe/]) {
    await page.goto(file);
    await page.getByRole("button", { name: language }).click();
    await page
      .getByRole("button", { name: "Approve this language", exact: true })
      .click();
    await expect(page).toHaveURL(`${file}?saved=review`);
  }
  await page
    .getByRole("button", { name: "Publish reviewed revision", exact: true })
    .click();
  await expect(page).toHaveURL(`${file}?saved=publish`);
  setStage("verify published Turkish project and private media denial");
  const visitor = await context.browser().newContext();
  try {
    const independent = await visitor.newPage();
    await independent.goto(`${origin}/tr/projects/${slug}`);
    await expect(
      independent.getByRole("heading", {
        name: "Kurgusal mühendislik projesi",
      }),
    ).toBeVisible();
    await independent.goto(`${origin}/tr`);
    await expect(
      independent.locator("#projects").getByRole("link", {
        name: "Kurgusal mühendislik projesi",
      }),
    ).toHaveAttribute("href", `/tr/projects/${slug}`);
    await expect(
      independent.getByText("Fictional engineering project"),
    ).toHaveCount(0);
    const denied = await visitor.request.get(
      `${origin}/api/owner/assets/${records.at(-1)}`,
    );
    assert.equal(denied.status(), 403);
    assert.match(denied.headers()["cache-control"], /private.*no-store/);
  } finally {
    await visitor.close();
  }
  setStage("withdraw, archive, restore and render the studios");
  await page
    .getByRole("button", { name: "Withdraw from publication", exact: true })
    .click();
  await expect(page).toHaveURL(`${file}?saved=withdraw`);
  await page.getByText("Archive options", { exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm archive", exact: true })
    .click();
  await expect(page).toHaveURL(`${file}?saved=archive`);
  await page
    .getByRole("button", { name: "Restore as draft", exact: true })
    .click();
  await expect(page).toHaveURL(`${file}?saved=restore`);
  for (const [path, heading] of [
    ["appearance", "Appearance & motion"],
    ["portrait", "Portrait"],
    ["seo", "SEO"],
    ["activity", "Activity"],
    ["settings", "Settings"],
  ]) {
    await page.goto(`${root}/${path}`);
    await expect(
      page.getByRole("heading", { name: heading, exact: true, level: 1 }),
    ).toBeVisible();
    await screenshot(page, `en-admin-${path}`);
  }

  setStage("verify localized appearance studio fields");
  const studioLabels = [
    ["en", "Settings section", "Content width"],
    ["ar", "قسم الإعدادات", "عرض المحتوى"],
    ["tr", "Ayar bölümü", "İçerik genişliği"],
  ];
  for (const [locale, sectionLabel, widthLabel] of studioLabels) {
    await page.goto(`${origin}/${locale}/owner/admin/appearance`);
    const form = page
      .locator("form")
      .filter({ has: page.locator('input[name="config"]') });
    await form.getByLabel(sectionLabel, { exact: true }).selectOption("layout");
    await expect(form.getByLabel(widthLabel, { exact: true })).toBeVisible();
    await screenshot(page, `${locale}-appearance-layout`);
  }

  setStage("record public baseline and draft-isolation evidence");
  const liveAppearanceId = await sqlLiveId(page);
  const appearanceVisitor = await context.browser().newContext({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 950 },
  });
  try {
    const independent = await appearanceVisitor.newPage();
    await independent.goto(`${origin}/en`);
    const baseline = await independent.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      motion: document.documentElement.dataset.motion,
      contentWidth: getComputedStyle(document.documentElement)
        .getPropertyValue("--container-page-content")
        .trim(),
      homeWidth: document.querySelector("main.home").getBoundingClientRect()
        .width,
      homePortrait: document.querySelectorAll("main.home .hero-visual").length,
    }));
    await screenshot(independent, "appearance-before-home");
    await independent.goto(`${origin}/en/about`);
    baseline.aboutPortrait = await independent
      .locator("main.page .portrait")
      .count();
    await screenshot(independent, "appearance-before-about");

    await page.goto(`${root}/appearance`);
    const form = page
      .locator("form")
      .filter({ has: page.locator('input[name="config"]') });
    const revisionForm = page.locator("form").filter({
      has: page.locator('input[name="operation"][value="save"]'),
    });
    assert.equal(
      await revisionForm.locator('input[name="live"]').inputValue(),
      liveAppearanceId,
    );
    const selectSection = async (section) =>
      form
        .getByLabel("Settings section", { exact: true })
        .selectOption(section);

    await selectSection("defaultTheme");
    await form
      .getByLabel("Default theme", { exact: true })
      .selectOption("dark");
    await selectSection("layout");
    await form.getByLabel("Content width", { exact: true }).fill("80rem");
    await selectSection("motion");
    await form
      .getByLabel("Motion preference", { exact: true })
      .selectOption("full");
    await selectSection("portrait");
    await form
      .getByLabel("Portrait placement", { exact: true })
      .selectOption("about");
    await form.getByLabel("Homepage", { exact: true }).uncheck();
    await form.getByLabel("About", { exact: true }).check();
    await selectSection("pageOverrides");
    await form.getByRole("button", { name: "Add entry", exact: true }).click();
    await form.getByLabel("Page", { exact: true }).selectOption("about");
    await form.getByLabel("Language", { exact: true }).selectOption("en");
    await form.getByLabel("Theme", { exact: true }).selectOption("dark");
    await form
      .getByLabel("Content density", { exact: true })
      .selectOption("compact");

    setStage("save and preview protected full public pages");
    await form
      .getByRole("button", { name: "Save as draft", exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`${root}/appearance\\?revision=`));
    const draftId = new URL(page.url()).searchParams.get("revision");
    assert.match(draftId ?? "", /^[a-f0-9-]{36}$/);
    studioRevisionIds.push(draftId);
    await expect(
      page.getByRole("link", { name: "Open full-page Home preview" }),
    ).toBeVisible();

    const anonymousPreview = await appearanceVisitor.request.get(
      `${origin}/owner-preview/en/home/${draftId}`,
      { maxRedirects: 0 },
    );
    assert.equal(anonymousPreview.status(), 307);
    assert.match(
      anonymousPreview.headers().location ?? "",
      /\/en\/owner\/sign-in/,
    );
    assert.match(anonymousPreview.headers()["cache-control"] ?? "", /no-store/);
    const previewResponse = await page.goto(
      `${origin}/owner-preview/en/home/${draftId}`,
    );
    assert.match(previewResponse?.headers()["cache-control"] ?? "", /no-store/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("html")).toHaveAttribute("data-motion", "full");
    await expect(page.locator("main.home .hero-visual")).toHaveCount(0);
    await screenshot(page, "appearance-draft-home");

    await page.goto(`${origin}/owner-preview/en/about/${draftId}`);
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("main.page .portrait")).toHaveCount(1);
    await expect(page.locator(".motion-frame")).toHaveAttribute(
      "data-motion-enabled",
      "false",
    );
    assert.equal(
      await page.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--layout-content-gap")
          .trim(),
      ),
      "1rem",
    );
    await screenshot(page, "appearance-draft-about");

    await page.goto(`${origin}/owner-preview/ar/about/${draftId}`);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    assert.notEqual(
      await page.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--layout-content-gap")
          .trim(),
      ),
      "1rem",
    );
    await screenshot(page, "appearance-draft-about-ar");

    await independent.goto(`${origin}/en`);
    await expect(independent.locator("html")).toHaveAttribute(
      "data-theme",
      baseline.theme,
    );
    await expect(independent.locator("html")).toHaveAttribute(
      "data-motion",
      baseline.motion,
    );
    assert.equal(
      await independent.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--container-page-content")
          .trim(),
      ),
      baseline.contentWidth,
    );
    await independent.goto(`${origin}/en/about`);
    assert.equal(
      await independent.locator("main.page .portrait").count(),
      baseline.aboutPortrait,
    );

    setStage("publish appearance and verify public runtime consumers");
    await page.goto(`${root}/appearance?revision=${draftId}`);
    await page
      .getByRole("button", { name: "Publish this draft", exact: true })
      .click();
    await expect(page).toHaveURL(`${root}/appearance`);
    const publishedId = await page
      .locator("form")
      .filter({ has: page.locator('input[name="config"]') })
      .locator('input[name="live"]')
      .inputValue();
    assert.equal(publishedId, draftId);

    await independent.goto(`${origin}/en`);
    await expect(independent.locator("html")).toHaveAttribute(
      "data-theme",
      "dark",
    );
    await expect(independent.locator("html")).toHaveAttribute(
      "data-motion",
      "full",
    );
    assert.equal(
      await independent.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--container-page-content")
          .trim(),
      ),
      "80rem",
    );
    assert.ok(
      (await independent
        .locator("main.home")
        .evaluate((element) => element.getBoundingClientRect().width)) >
        baseline.homeWidth,
    );
    await expect(independent.locator(".motion-frame")).toHaveAttribute(
      "data-motion-enabled",
      "false",
    );
    await expect(independent.locator("main.home .hero-visual")).toHaveCount(0);
    await screenshot(independent, "appearance-after-home");

    await independent.goto(`${origin}/en/about`);
    await expect(independent.locator("main.page .portrait")).toHaveCount(1);
    assert.equal(
      await independent.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--layout-content-gap")
          .trim(),
      ),
      "1rem",
    );
    await independent.locator("html").evaluate((html) => {
      html.dataset.theme = "light";
    });
    assert.notEqual(
      await independent.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--layout-content-gap")
          .trim(),
      ),
      "1rem",
    );
    await independent.locator("html").evaluate((html) => {
      html.dataset.theme = "dark";
    });
    await independent.goto(`${origin}/ar/about`);
    await expect(independent.locator("html")).toHaveAttribute("dir", "rtl");
    assert.notEqual(
      await independent.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--layout-content-gap")
          .trim(),
      ),
      "1rem",
    );
    await screenshot(independent, "appearance-after-about-ar");

    setStage("restore previous appearance revision");
    await page.goto(`${root}/appearance?revision=${liveAppearanceId}`);
    const previousVersion = page.locator("details").filter({
      has: page.locator(`input[name="source"][value="${liveAppearanceId}"]`),
    });
    await previousVersion.locator("summary").click();
    await previousVersion
      .getByRole("button", { name: "Confirm restore and publish" })
      .click();
    await expect(page).toHaveURL(`${root}/appearance`);
    const previousRestoreId = await page
      .locator("form")
      .filter({ has: page.locator('input[name="config"]') })
      .locator('input[name="live"]')
      .inputValue();
    assert.notEqual(previousRestoreId, liveAppearanceId);
    assert.notEqual(previousRestoreId, draftId);
    studioRevisionIds.push(previousRestoreId);
    await independent.goto(`${origin}/en`);
    await expect(independent.locator("html")).toHaveAttribute(
      "data-theme",
      baseline.theme,
    );
    assert.equal(
      await independent.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--container-page-content")
          .trim(),
      ),
      baseline.contentWidth,
    );
    await expect(independent.locator("main.home .hero-visual")).toHaveCount(
      baseline.homePortrait,
    );
    await independent.goto(`${origin}/en/about`);
    assert.equal(
      await independent.locator("main.page .portrait").count(),
      baseline.aboutPortrait,
    );
    await screenshot(independent, "appearance-restored-previous");

    setStage("restore approved Phase 03.3 appearance baseline");
    const baselineRestore = page.locator("details").filter({
      has: page.locator('input[name="operation"][value="baseline"]'),
    });
    await baselineRestore.locator("summary").click();
    await baselineRestore
      .getByRole("button", { name: "Confirm baseline restore" })
      .click();
    await expect(page).toHaveURL(`${root}/appearance`);
    const restoredBaselineId = await page
      .locator("form")
      .filter({ has: page.locator('input[name="config"]') })
      .locator('input[name="live"]')
      .inputValue();
    assert.notEqual(restoredBaselineId, previousRestoreId);
    studioRevisionIds.push(restoredBaselineId);
    await independent.goto(`${origin}/en`);
    await expect(independent.locator("html")).toHaveAttribute(
      "data-theme",
      "system",
    );
    await expect(independent.locator("html")).toHaveAttribute(
      "data-motion",
      "system",
    );
    assert.equal(
      await independent.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--container-page-content")
          .trim(),
      ),
      "75rem",
    );
    await expect(independent.locator("main.home .hero-visual")).toHaveCount(1);
    await independent.goto(`${origin}/en/about`);
    await expect(independent.locator("main.page .portrait")).toHaveCount(0);
    await screenshot(independent, "appearance-restored-phase033");
  } finally {
    await appearanceVisitor.close();
  }

  console.log(
    "Production Chromium passed synthetic Admin EN/AR/TR, RTL mobile keyboard and axe, protected full-page appearance draft preview, public draft isolation, theme/page/locale overrides, reduced-motion enforcement, Home/About portrait placement, publication, previous-version restore and Phase 03.3 baseline restore.",
  );
}

async function sqlLiveId(page) {
  const form = page.locator("form").filter({
    has: page.locator('input[name="config"]'),
  });
  const id = await form.locator('input[name="live"]').inputValue();
  assert.match(id, /^[a-f0-9-]{36}$/);
  return id;
}

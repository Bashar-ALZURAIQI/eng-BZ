import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { AxeBuilder } from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { defaultAppearanceConfig } from "../src/lib/design/appearance.ts";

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
    page.getByRole("searchbox", { name: "البحث في السجلات" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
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
  await expect(
    page.getByRole("button", { name: /Türkçe.*Incomplete/ }),
  ).toBeVisible();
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
  await page.getByRole("tab", { name: "Details", exact: true }).click();
  await page
    .getByLabel("Visibility on publication")
    .selectOption("public_view_only");
  await page.getByLabel("Featured", { exact: true }).check();
  await page.getByLabel("Project state").selectOption("completed");
  await page.getByLabel("Start year", { exact: true }).fill("2020");
  await page.getByLabel("End year", { exact: true }).fill("2022");
  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().startsWith(file),
    ),
    page.getByRole("button", { name: "Save draft", exact: true }).click(),
  ]);
  await page.goto(file);
  await expect(
    page.getByRole("button", { name: /Türkçe.*Awaiting review/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /English/ }).click();
  setStage("preview persisted English draft");
  await page.getByRole("tab", { name: "Preview", exact: true }).click();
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
      .getByRole("tab", { name: "Review & publishing", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Approve this language", exact: true })
      .click();
    await expect(page).toHaveURL(`${file}?saved=review`);
  }
  await page
    .getByRole("button", { name: "Publish reviewed revision", exact: true })
    .click();
  await page
    .getByRole("dialog")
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
    if (process.env.ENG_BZ_TEST_PORTFOLIO === "true") {
      await independent.goto(
        `${origin}/tr/journey?year=2021&category=technical`,
      );
      await expect(
        independent.getByRole("link", { name: "Kurgusal mühendislik projesi" }),
      ).toHaveAttribute("href", `/tr/projects/${slug}`);
      await independent.goto(
        `${origin}/tr/journey?year=2019&category=technical`,
      );
      await expect(
        independent.getByRole("link", { name: "Kurgusal mühendislik projesi" }),
      ).toHaveCount(0);
    }
  } finally {
    await visitor.close();
  }
  if (process.env.ENG_BZ_TEST_PORTFOLIO === "true") {
    setStage("publish professional audience selection");
    await page.goto(`${root}/portfolio`);
    const professional = page.locator("section").filter({
      has: page.getByRole("heading", {
        name: "Professional profile",
        exact: true,
      }),
    });
    await professional
      .getByRole("checkbox", {
        name: "Include · Fictional engineering project",
      })
      .check();
    await professional
      .getByRole("button", { name: "Feature · Fictional engineering project" })
      .click();
    await professional
      .getByRole("button", { name: "Save and preview draft" })
      .click();
    await expect(page).toHaveURL(
      /portfolio\/preview\?audience=professional&revision=/,
    );
    await expect(
      page.getByRole("heading", { name: "Featured records" }),
    ).toBeVisible();
    const deniedPreview = await fetch(page.url(), { redirect: "manual" });
    assert.equal(deniedPreview.status, 307);
    assert.match(
      deniedPreview.headers.get("cache-control") ?? "",
      /private.*no-store/,
    );
    assert.ok(
      !(await (await fetch(`${origin}/tr/professional`)).text()).includes(
        "Kurgusal mühendislik projesi",
      ),
    );
    await page
      .getByRole("link", { name: "Back to audience revisions" })
      .click();
    await professional
      .getByText("Audience revision history", { exact: true })
      .click();
    await professional
      .getByRole("button", { name: "Publish this draft" })
      .click();
    await professional
      .getByRole("dialog", { name: "Publish this draft" })
      .getByRole("button", { name: "Publish this draft" })
      .click();
    await expect
      .poll(async () => {
        const response = await fetch(`${origin}/tr/professional`);
        return (await response.text()).includes("Kurgusal mühendislik projesi");
      })
      .toBe(true);
    await page.reload();
    await expect(
      professional.getByRole("checkbox", {
        name: "Include · Fictional engineering project",
      }),
    ).toBeChecked();
    const academic = await fetch(`${origin}/tr/academic`);
    assert.ok(
      !(await academic.text()).includes("Kurgusal mühendislik projesi"),
    );
    const selection = await professional
      .locator('input[name="revision"]')
      .first()
      .inputValue();
    await professional
      .getByRole("group", { name: "Fictional engineering project" })
      .getByLabel("Include")
      .uncheck();
    await professional
      .getByRole("button", { name: "Publish selection" })
      .click();
    await expect
      .poll(async () =>
        (await (await fetch(`${origin}/tr/professional`)).text()).includes(
          "Kurgusal mühendislik projesi",
        ),
      )
      .toBe(false);
    const history = professional
      .locator("details")
      .filter({ hasText: "Audience revision history" });
    if ((await history.getAttribute("open")) === null)
      await history.locator("summary").click();
    await history
      .locator("li")
      .filter({
        has: page.locator(`a[href$="revision=${selection}"]`),
      })
      .getByRole("button", { name: "Restore this revision" })
      .click();
    await expect
      .poll(async () =>
        (await (await fetch(`${origin}/tr/professional`)).text()).includes(
          "Kurgusal mühendislik projesi",
        ),
      )
      .toBe(true);
    await page.goto(file);
  }
  setStage("withdraw, archive, restore and render the studios");
  await page
    .getByRole("tab", { name: "Review & publishing", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Withdraw from publication", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Withdraw from publication", exact: true })
    .click();
  await expect(page).toHaveURL(`${file}?saved=withdraw`);
  if (process.env.ENG_BZ_TEST_PORTFOLIO === "true") {
    const withdrawn = await fetch(`${origin}/tr/professional`);
    assert.ok(
      !(await withdrawn.text()).includes("Kurgusal mühendislik projesi"),
    );
  }
  await page
    .getByRole("tab", { name: "Review & publishing", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Archive record", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Archive record", exact: true })
    .click();
  await expect(page).toHaveURL(`${file}?saved=archive`);
  await page
    .getByRole("button", { name: "Restore as draft", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Restore as draft", exact: true })
    .click();
  await expect(page).toHaveURL(`${file}?saved=restore`);
  if (process.env.ENG_BZ_TEST_PORTFOLIO === "true") {
    setStage(
      "verify a reviewed research proposal on its localized detail route",
    );
    const researchSlug = `${slug}-proposal`;
    await page.goto(`${root}/content?create=1`);
    const researchId = await page.locator('form input[name="id"]').inputValue();
    records.push(researchId);
    await page.getByLabel("Record type").selectOption("research");
    await page.getByLabel("URL identifier").fill(researchSlug);
    await page
      .getByRole("button", { name: "Create draft", exact: true })
      .click();
    const researchEditor = `${root}/content/${researchId}`;
    await expect(page).toHaveURL(researchEditor);
    const languages = [
      {
        button: /English/,
        title: "Title",
        summary: "Summary",
        value: "Synthetic research proposal",
      },
      {
        button: /العربية/,
        title: "العنوان",
        summary: "الملخص",
        value: "مقترح بحثي اصطناعي",
      },
      {
        button: /Türkçe/,
        title: "Başlık",
        summary: "Özet",
        value: "Sentetik araştırma önerisi",
      },
    ];
    for (const entry of languages) {
      await page.getByRole("button", { name: entry.button }).click();
      await page.getByLabel(entry.title, { exact: true }).fill(entry.value);
      await page.getByLabel(entry.summary, { exact: true }).fill(entry.value);
    }
    await page.getByRole("tab", { name: "Details", exact: true }).click();
    await page
      .getByLabel("Visibility on publication")
      .selectOption("public_view_only");
    await page.getByLabel("Research state").selectOption("proposal");
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(page).toHaveURL(`${researchEditor}?saved=save`);
    for (const { button } of languages) {
      await page.goto(researchEditor);
      await page.getByRole("button", { name: button }).click();
      await page
        .getByRole("tab", { name: "Review & publishing", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Approve this language", exact: true })
        .click();
      await expect(page).toHaveURL(`${researchEditor}?saved=review`);
    }
    await page
      .getByRole("button", { name: "Publish reviewed revision" })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Publish reviewed revision" })
      .click();
    await expect(page).toHaveURL(`${researchEditor}?saved=publish`);
    const detail = `${origin}/tr/research/${researchSlug}`;
    const response = await fetch(detail);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /Sentetik araştırma önerisi/);
    await page.goto(
      `${root}/portfolio/inventory?kind=research&record=${researchId}`,
    );
    await expect(
      page.getByRole("heading", { name: "Content readiness" }),
    ).toBeVisible();
    await expect(
      page.getByRole("listitem").filter({ hasText: /^(EN|AR|TR) Reviewed$/ }),
    ).toHaveCount(3);
    await expect(page.getByText(/^Current revision \d+ · Live$/)).toBeVisible();
    await expect(page.getByText(/No source reference entered/)).toBeVisible();
    await expect(page.getByText("Academic profile Not selected")).toBeVisible();
    setStage("publish a skill with a canonical research evidence reference");
    await page.goto(`${root}/content?create=1`);
    const skillId = await page.locator('form input[name="id"]').inputValue();
    records.push(skillId);
    const skillEditor = `${root}/content/${skillId}`;
    await page.getByLabel("Record type").selectOption("skill");
    await page.getByLabel("URL identifier").fill(`${slug}-skill`);
    await page
      .getByRole("button", { name: "Create draft", exact: true })
      .click();
    await expect(page).toHaveURL(skillEditor);
    for (const [index, entry] of languages.entries()) {
      const title = [
        "Synthetic evidence skill",
        "مهارة اختبارية",
        "Sentetik beceri",
      ][index];
      await page.getByRole("button", { name: entry.button }).click();
      await page.getByLabel(entry.title, { exact: true }).fill(title);
      await page.getByLabel(entry.summary, { exact: true }).fill(title);
    }
    await page.getByRole("tab", { name: "Details", exact: true }).click();
    await page
      .getByLabel("Category", { exact: true })
      .fill("Synthetic engineering");
    await page
      .getByLabel("Visibility on publication")
      .selectOption("public_view_only");
    await page
      .getByRole("group", { name: "Related published records" })
      .getByLabel("Choose a result")
      .selectOption(researchId);
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(page).toHaveURL(`${skillEditor}?saved=save`);
    const skillsUrl = `${origin}/ar/skills?category=Synthetic%20engineering`;
    const evidenceHref = `href="/ar/research/${researchSlug}"`;
    assert.ok(!(await (await fetch(skillsUrl)).text()).includes(evidenceHref));
    for (const { button } of languages) {
      await page.goto(skillEditor);
      await page.getByRole("button", { name: button }).click();
      await page
        .getByRole("tab", { name: "Review & publishing", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Approve this language", exact: true })
        .click();
      await expect(page).toHaveURL(`${skillEditor}?saved=review`);
    }
    await page
      .getByRole("button", { name: "Publish reviewed revision" })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Publish reviewed revision" })
      .click();
    await expect(page).toHaveURL(`${skillEditor}?saved=publish`);
    assert.ok((await (await fetch(skillsUrl)).text()).includes(evidenceHref));
    await page.goto(researchEditor);
    await page
      .getByRole("tab", { name: "Review & publishing", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Withdraw from publication" })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Withdraw from publication" })
      .click();
    await expect(page).toHaveURL(`${researchEditor}?saved=withdraw`);
    assert.equal((await fetch(detail)).status, 404);
    assert.ok(!(await (await fetch(skillsUrl)).text()).includes(evidenceHref));
    setStage(
      "verify explicit credential identifier approval and populated filters",
    );
    const credentialSlug = `${slug}-credential`;
    await page.goto(`${root}/content?create=1`);
    const credentialId = await page
      .locator('form input[name="id"]')
      .inputValue();
    records.push(credentialId);
    const credentialEditor = `${root}/content/${credentialId}`;
    await page.getByLabel("Record type").selectOption("credential");
    await page.getByLabel("URL identifier").fill(credentialSlug);
    await page
      .getByRole("button", { name: "Create draft", exact: true })
      .click();
    await expect(page).toHaveURL(credentialEditor);
    for (const [index, entry] of languages.entries()) {
      const title = [
        "Synthetic credential",
        "شهادة اختبارية",
        "Sentetik belge",
      ][index];
      await page.getByRole("button", { name: entry.button }).click();
      await page.getByLabel(entry.title, { exact: true }).fill(title);
      await page.getByLabel(entry.summary, { exact: true }).fill(title);
    }
    await page.getByRole("tab", { name: "Details", exact: true }).click();
    await page
      .getByLabel("Visibility on publication")
      .selectOption("public_view_only");
    await page.getByLabel("Credential type").selectOption("training");
    await page.getByLabel("Issuer", { exact: true }).fill("Synthetic issuer");
    await page.getByLabel("Issue date", { exact: true }).fill("2024-06-10");
    await page
      .getByLabel("Credential number", { exact: true })
      .fill("SYN-VERIFY-001");
    await page
      .getByRole("combobox", { name: /^Verification/ })
      .selectOption("verified");
    await page
      .getByRole("group", { name: "Related published records" })
      .getByLabel("Choose a result")
      .selectOption(skillId);
    const saveCredential = async () => {
      await page
        .getByRole("button", { name: "Save draft", exact: true })
        .click();
      await expect(page).toHaveURL(`${credentialEditor}?saved=save`);
    };
    const publishCredential = async () => {
      for (const { button } of languages) {
        await page.goto(credentialEditor);
        await page.getByRole("button", { name: button }).click();
        await page
          .getByRole("tab", { name: "Review & publishing", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Approve this language", exact: true })
          .click();
        await expect(page).toHaveURL(`${credentialEditor}?saved=review`);
      }
      await page
        .getByRole("button", { name: "Publish reviewed revision" })
        .click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Publish reviewed revision" })
        .click();
      await expect(page).toHaveURL(`${credentialEditor}?saved=publish`);
    };
    await saveCredential();
    await publishCredential();
    const credentialPath = `/en/credentials/${credentialSlug}`;
    const readCredential = async () =>
      (await fetch(origin + credentialPath)).text();
    assert.match(await readCredential(), /Verified by the owner/);
    assert.ok(
      (await readCredential()).includes(
        `/en/skills#record-skill-${slug}-skill`,
      ),
    );
    assert.doesNotMatch(await readCredential(), /SYN-VERIFY-001/);
    const catalog = `${origin}/en/credentials?category=training&issuer=Synthetic%20issuer`;
    assert.ok(
      (await (await fetch(`${catalog}&year=2024`)).text()).includes(
        credentialPath,
      ),
    );
    assert.ok(
      !(await (await fetch(`${catalog}&year=2023`)).text()).includes(
        credentialPath,
      ),
    );
    await page.getByRole("tab", { name: "Details", exact: true }).click();
    await page.getByLabel("Publish credential number").check();
    await saveCredential();
    assert.doesNotMatch(await readCredential(), /SYN-VERIFY-001/);
    await publishCredential();
    assert.match(await readCredential(), /SYN-VERIFY-001/);
    await page
      .getByRole("tab", { name: "Review & publishing", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Withdraw from publication" })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Withdraw from publication" })
      .click();
    await expect(page).toHaveURL(`${credentialEditor}?saved=withdraw`);
    assert.equal((await fetch(origin + credentialPath)).status, 404);
  }
  for (const [path, heading] of [
    ["appearance", "Appearance & motion"],
    ["portrait", "Portrait"],
    ["seo", "SEO Studio"],
    ["activity", "Activity"],
    ["settings", "System Control Center"],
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
    colorScheme: "light",
    viewport: { width: 1440, height: 950 },
  });
  try {
    const independent = await appearanceVisitor.newPage();
    const pageWidthInRem = () =>
      independent.locator("main.page").evaluate((element) => {
        const pageWidth = Number.parseFloat(
          getComputedStyle(element).maxInlineSize,
        );
        const rootSize = Number.parseFloat(
          getComputedStyle(document.documentElement).fontSize,
        );
        return pageWidth / rootSize;
      });
    await independent.goto(`${origin}/en`);
    const baseline = await independent.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      motion: document.documentElement.dataset.motion,
      homePortrait: document.querySelectorAll("main.home .hero-visual").length,
    }));
    await screenshot(independent, "appearance-before-home");
    await independent.goto(`${origin}/en/about`);
    baseline.aboutPortrait = await independent
      .locator("main.page .portrait")
      .count();
    baseline.aboutContentWidth = await pageWidthInRem();
    await screenshot(independent, "appearance-before-about");

    await page.goto(`${root}/appearance`);
    const form = page
      .locator("form")
      .filter({ has: page.locator('input[name="config"]') });
    const sectionSelector = form.getByLabel("Settings section", {
      exact: true,
    });
    const revisionForm = page.locator("form").filter({
      has: page.locator('input[name="operation"][value="save"]'),
    });
    assert.equal(
      await revisionForm.locator('input[name="live"]').inputValue(),
      liveAppearanceId,
    );
    const selectSection = async (section) => {
      const available = await sectionSelector
        .locator("option")
        .evaluateAll((options) => options.map((option) => option.value));
      assert.ok(
        available.includes(section),
        `Missing studio section ${section}: ${available.join(", ")}`,
      );
      await sectionSelector.selectOption(section);
    };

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
    await expect(page.locator("main.home .hero-visual")).toHaveCount(
      baseline.homePortrait,
    );
    await screenshot(page, "appearance-draft-home");

    await page.goto(`${origin}/owner-preview/en/about/${draftId}`);
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("main.page .portrait")).toHaveCount(
      baseline.aboutPortrait,
    );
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
    await independent.goto(`${origin}/en/about`);
    assert.equal(await pageWidthInRem(), baseline.aboutContentWidth);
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
    await expect(independent.locator(".motion-frame")).toHaveAttribute(
      "data-motion-enabled",
      "false",
    );
    await expect(independent.locator("main.home .hero-visual")).toHaveCount(
      baseline.homePortrait,
    );
    await screenshot(independent, "appearance-after-home");

    await independent.goto(`${origin}/en/about`);
    await expect(independent.locator("main.page .portrait")).toHaveCount(
      baseline.aboutPortrait,
    );
    assert.equal(await pageWidthInRem(), 80);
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
    await expect(independent.locator("main.home .hero-visual")).toHaveCount(
      baseline.homePortrait,
    );
    await independent.goto(`${origin}/en/about`);
    assert.equal(await pageWidthInRem(), baseline.aboutContentWidth);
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
    const restoredBaselineInput = page
      .locator("form")
      .filter({ has: page.locator('input[name="config"]') })
      .locator('input[name="live"]');
    await expect(restoredBaselineInput).not.toHaveValue(previousRestoreId);
    const restoredBaselineId = await restoredBaselineInput.inputValue();
    studioRevisionIds.push(restoredBaselineId);
    await independent.goto(`${origin}/en`);
    await expect(independent.locator("html")).toHaveAttribute(
      "data-theme",
      baseline.theme,
    );
    await expect(independent.locator("html")).toHaveAttribute(
      "data-motion",
      baseline.motion,
    );
    await expect(independent.locator("main.home .hero-visual")).toHaveCount(1);
    await independent.goto(`${origin}/en/about`);
    assert.equal(await pageWidthInRem(), 75);
    await expect(independent.locator("main.page .portrait")).toHaveCount(0);
    await screenshot(independent, "appearance-restored-phase033");

    setStage("publish and restore Phase 03.3 portrait settings");
    await page.goto(`${root}/portrait`);
    const portraitForm = page
      .locator("form")
      .filter({ has: page.locator('input[name="config"]') });
    const portraitBaselineId = await portraitForm
      .locator('input[name="live"]')
      .inputValue();
    assert.equal(portraitBaselineId, restoredBaselineId);
    const portraitBaselineConfig = JSON.parse(
      await portraitForm.locator('input[name="config"]').inputValue(),
    );
    assert.deepEqual(portraitBaselineConfig, defaultAppearanceConfig);
    await portraitForm
      .getByLabel("Portrait placement", { exact: true })
      .selectOption("about");
    await portraitForm.getByLabel("Homepage", { exact: true }).uncheck();
    await portraitForm.getByLabel("About", { exact: true }).check();
    await portraitForm
      .getByLabel("Professional profile", { exact: true })
      .check();
    await portraitForm.getByLabel("Academic profile", { exact: true }).check();
    await portraitForm
      .getByRole("button", { name: "Save as draft", exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`${root}/portrait\\?revision=`));
    const portraitDraftId = new URL(page.url()).searchParams.get("revision");
    assert.match(portraitDraftId ?? "", /^[a-f0-9-]{36}$/);
    studioRevisionIds.push(portraitDraftId);

    await independent.goto(`${origin}/en`);
    await expect(independent.locator("main.home .hero-visual")).toHaveCount(1);
    await independent.goto(`${origin}/en/about`);
    await expect(independent.locator("main.page .portrait")).toHaveCount(0);

    await page.goto(`${origin}/owner-preview/en/home/${portraitDraftId}`);
    await expect(page.locator("main.home .hero-visual")).toHaveCount(0);
    await screenshot(page, "portrait-draft-home");
    await page.goto(`${origin}/owner-preview/en/about/${portraitDraftId}`);
    await expect(page.locator("main.page .portrait")).toHaveCount(1);
    await screenshot(page, "portrait-draft-about");
    for (const audience of ["professional", "academic"]) {
      await independent.goto(`${origin}/tr/${audience}`);
      await expect(independent.locator("main.page .portrait")).toHaveCount(0);
      await page.goto(
        `${origin}/owner-preview/tr/${audience}/${portraitDraftId}`,
      );
      await expect(page.locator("main.page .portrait")).toHaveCount(1);
    }

    await page.goto(`${root}/portrait?revision=${portraitDraftId}`);
    await page
      .getByRole("button", { name: "Publish this draft", exact: true })
      .click();
    await expect(page).toHaveURL(`${root}/portrait`);
    const portraitPublishedId = await page
      .locator("form")
      .filter({ has: page.locator('input[name="config"]') })
      .locator('input[name="live"]')
      .inputValue();
    assert.equal(portraitPublishedId, portraitDraftId);

    await independent.goto(`${origin}/en`);
    await expect(independent.locator("main.home .hero-visual")).toHaveCount(0);
    await screenshot(independent, "portrait-after-home");
    await independent.goto(`${origin}/en/about`);
    await expect(independent.locator("main.page .portrait")).toHaveCount(1);
    await screenshot(independent, "portrait-after-about");
    for (const audience of ["professional", "academic"]) {
      await independent.goto(`${origin}/ar/${audience}`);
      await expect(independent.locator("main.page .portrait")).toHaveCount(1);
    }

    const restorePortrait = page.locator("details").filter({
      has: page.locator(`input[name="source"][value="${portraitBaselineId}"]`),
    });
    await restorePortrait.locator("summary").click();
    await restorePortrait
      .getByRole("button", { name: "Confirm restore and publish" })
      .click();
    await expect(page).toHaveURL(`${root}/portrait`);
    const portraitRestoredInput = page
      .locator("form")
      .filter({ has: page.locator('input[name="config"]') })
      .locator('input[name="live"]');
    await expect(portraitRestoredInput).not.toHaveValue(portraitPublishedId);
    const portraitRestoredId = await portraitRestoredInput.inputValue();
    assert.notEqual(portraitRestoredId, portraitBaselineId);
    assert.notEqual(portraitRestoredId, portraitDraftId);
    studioRevisionIds.push(portraitRestoredId);
    assert.deepEqual(
      JSON.parse(
        await page
          .locator("form")
          .filter({ has: page.locator('input[name="config"]') })
          .locator('input[name="config"]')
          .inputValue(),
      ),
      defaultAppearanceConfig,
    );
    await independent.goto(`${origin}/en`);
    await expect(independent.locator("main.home .hero-visual")).toHaveCount(1);
    await independent.goto(`${origin}/en/about`);
    await expect(independent.locator("main.page .portrait")).toHaveCount(0);
    await screenshot(independent, "portrait-restored-phase033");
    for (const audience of ["professional", "academic"]) {
      await independent.goto(`${origin}/ar/${audience}`);
      await expect(independent.locator("main.page .portrait")).toHaveCount(0);
    }
  } finally {
    await appearanceVisitor.close();
  }

  console.log(
    "Production Chromium passed synthetic Admin EN/AR/TR, RTL mobile keyboard and axe, protected full-page appearance draft preview, public draft isolation, theme/page/locale overrides, reduced-motion enforcement, portrait-studio draft isolation, Home/About publication and restoration, and the Phase 03.3 baseline.",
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

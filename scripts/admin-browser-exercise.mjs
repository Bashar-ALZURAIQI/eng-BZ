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
  console.log(
    "Production Chromium passed synthetic Admin EN/AR/TR, RTL mobile keyboard and axe, draft/preview/review/publication, public Turkish detail, withdrawal, archive, restore and studio rendering.",
  );
}

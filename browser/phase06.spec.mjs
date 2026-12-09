import { expect, test } from "@playwright/test";

test("admin aliases and direct private resources fail closed without a live owner", async ({
  request,
  page,
}) => {
  for (const [prefix, lang] of [
    ["/admin", "en"],
    ["/ar/admin/content", "ar"],
    ["/tr/owner/admin/seo", "tr"],
  ]) {
    const response = await page.goto(prefix);
    await expect(page).toHaveURL(new RegExp(`/${lang}/owner/sign-in$`));
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(response.headers()["content-security-policy"]).toContain(
      "frame-ancestors 'none'",
    );
    expect(response.headers()["x-robots-tag"]).toContain("noindex");
    await expect(page.locator(".admin-workspace")).toHaveCount(0);
  }
  const blocked = await request.get(
    "/api/owner/assets/00000000-0000-4000-8000-000000000001",
  );
  expect(blocked.status()).toBe(403);
  expect(blocked.headers()["cache-control"]).toContain("no-store");
  expect(await blocked.text()).toBe("");
  const draftPreview = await page.goto(
    "/owner-preview/en/home/00000000-0000-4000-8000-000000000001",
  );
  await expect(page).toHaveURL(/\/en\/owner\/sign-in$/);
  expect(draftPreview?.headers()["cache-control"]).toContain("no-store");
  expect(draftPreview?.headers()["x-robots-tag"]).toContain("noindex");
});

test("the homepage preserves its localized base section sequence in EN, AR and TR", async ({
  page,
}) => {
  for (const [locale, direction] of [
    ["en", "ltr"],
    ["ar", "rtl"],
    ["tr", "ltr"],
  ]) {
    await page.goto(`/${locale}`);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("html")).toHaveAttribute("dir", direction);
    await expect(page.locator(".home > #home")).toHaveCount(1);
    await expect(page.locator(".home > #about")).toHaveCount(1);
    const sectionIds = await page
      .locator(".home > section")
      .evaluateAll((sections) => sections.map((section) => section.id));
    expect(sectionIds.indexOf("home")).toBeLessThan(
      sectionIds.indexOf("about"),
    );
    if (sectionIds.includes("contact")) {
      expect(sectionIds.indexOf("about")).toBeLessThan(
        sectionIds.indexOf("contact"),
      );
    }
  }
});

import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("localized portfolio routes render sparse pages and protect private previews", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 850 });
  const routes = [
    "professional",
    "academic",
    "skills",
    "journey",
    "credentials",
    "research",
    "journey/gallery",
  ];
  for (const locale of ["en", "ar", "tr"]) {
    for (const route of routes) {
      const response = await page.goto(`/${locale}/${route}`);
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute(
        "dir",
        locale === "ar" ? "rtl" : "ltr",
      );
      await expect(
        page.getByRole("main").getByRole("heading", { level: 1 }),
      ).toBeVisible();
    }
  }
  await page.goto("/ar/journey/gallery");
  const { violations } = await new AxeBuilder({ page })
    .include("main")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  for (const group of ["credentials", "research"]) {
    expect(
      (await request.get(`/en/${group}/unknown-portfolio-fixture`)).status(),
    ).toBe(404);
  }
  const privatePreview = await request.get(
    "/owner-preview/ar/academic/00000000-0000-4000-8000-000000000001",
    { maxRedirects: 0 },
  );
  expect(privatePreview.status()).toBe(307);
  expect(privatePreview.headers()["cache-control"]).toContain("no-store");
  expect(privatePreview.headers()["x-robots-tag"]).toContain("noindex");
});

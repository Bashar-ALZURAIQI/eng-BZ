import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { selectTheme } from "./helpers.mjs";

const widths = [320, 390, 768, 1024, 1440, 1920];

test("the review route renders three complete concepts in every locale and theme", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/en/design-review");
  await expect(page.locator(".dr-root")).toBeVisible();
  await expect(page.locator(".dr-notice")).toContainText("Synthetic preview");

  for (const concept of ["a", "b", "c"]) {
    await page.goto(`/en/design-review?concept=${concept}&type=manrope`);
    const preview = page.locator(`[data-review-concept="${concept}"]`);
    await expect(preview).toBeVisible();
    await expect(
      page.getByRole("main").getByRole("heading", { level: 1 }),
    ).toHaveCount(1);
    expect(await preview.locator("section").count()).toBeGreaterThan(6);
    await expect(page.locator(".dr-footer")).toBeVisible();
  }

  await page.goto("/ar/design-review?concept=b");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator(".dr-header")).toBeVisible();
  await page.locator(".dr-type-menu summary").click();
  await page.locator('.dr-type-menu a[href*="type=cairo"]').click();
  await expect(page.locator(".dr-root")).toHaveAttribute(
    "data-review-type",
    "cairo",
  );
  expect(
    await page
      .locator("main h1")
      .evaluate((element) => getComputedStyle(element).fontFamily),
  ).toContain("Cairo");
  await selectTheme(page, "light", ".dr-bar");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator(".dr-locale-switch a[hreflang='tr']").click();
  await expect(page).toHaveURL(/\/tr\/design-review\?concept=b/);
  await expect(page.locator("html")).toHaveAttribute("lang", "tr");

  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
      `${width}px`,
    ).toBeLessThanOrEqual(0);
    await expect(page.locator("main h1")).toBeVisible();
  }

  expect(errors).toEqual([]);
});

test("typography comparison renders all nine candidates with shared content", async ({
  page,
}) => {
  await page.goto("/en/design-review?view=typography");
  await expect(page.locator(".dr-type-card")).toHaveCount(9);
  for (const name of [
    "Manrope",
    "Plus Jakarta Sans",
    "Inter",
    "Space Grotesk",
    "IBM Plex Sans Arabic",
    "Cairo",
    "Tajawal",
    "Noto Sans Arabic",
    "Alexandria",
  ]) {
    await expect(
      page.getByRole("heading", { level: 3, name, exact: true }),
    ).toBeVisible();
  }
  await expect(page.locator(".dr-type-turkish").first()).toContainText(
    "Bilgisayar Mühendisliği",
  );
  await expect(
    page.locator(".dr-type-card--arabic .dr-type-specimen").first(),
  ).toHaveAttribute("dir", "rtl");

  await page.setViewportSize({ width: 320, height: 900 });
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map(({ target }) => target),
    })),
  ).toEqual([]);
});

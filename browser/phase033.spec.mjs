import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { selectTheme } from "./helpers.mjs";

const groups = [
  "",
  "/about",
  "/projects",
  "/research",
  "/credentials",
  "/journey",
  "/contact",
];
const recordSelectors = {
  home: ".project-feature",
  projects: ".project-index-item",
  research: ".research-listing .record-row",
  credentials: ".credential-listing .record-row",
  journey: ".journey-timeline > li",
};

test("public pages retain compact headings and locale controls without publishing language", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  for (const locale of ["en", "ar", "tr"]) {
    for (const group of groups) {
      const route = `/${locale}${group}`;
      expect((await page.goto(route)).status(), route).toBe(200);
      const header = page.locator(".site-header");
      const languages = header.locator(".language-list a");
      await expect(languages).toHaveText(["EN", "AR", "TR"]);
      await expect(languages.nth(0)).toHaveAccessibleName("EN English");
      await expect(languages.nth(1)).toHaveAccessibleName("AR العربية");
      await expect(languages.nth(2)).toHaveAccessibleName("TR Türkçe");
      await expect(
        header.locator('.language-list a[aria-current="page"]'),
      ).toHaveAttribute("href", route);
      if (group) {
        const height = await page
          .locator(".page-header")
          .evaluate((el) => el.getBoundingClientRect().height);
        expect(height, route).toBeLessThan(210);
      } else {
        await expect(
          page.locator(
            ".home-explore, #expertise, #credentials, #research, #journey",
          ),
        ).toHaveCount(0);
      }
      await expect(page.locator("main")).not.toContainText(
        /owner approval|approval of the owner|اعتماد المالك|sahip onayı/i,
      );
    }
  }
  await page.goto("/ar");
  const footer = page.locator(".site-footer");
  const [logo, tagline] = await Promise.all([
    footer.locator(".footer-brand .brand-logo").boundingBox(),
    footer.locator(".footer-brand p").boundingBox(),
  ]);
  expect(
    Math.abs(logo.x + logo.width - tagline.x - tagline.width),
  ).toBeLessThan(2);
  await expect(footer.locator(".brand-logo")).toHaveAttribute("dir", "ltr");
  await page.goto("/ar/contact");
  for (const theme of ["dark", "light"]) {
    await selectTheme(page, theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      result.violations.map(({ id }) => id),
      theme,
    ).toEqual([]);
  }
});

test("development preview exercises the real templates at five content densities", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 820 });
  for (const [view, selector] of Object.entries(recordSelectors)) {
    for (const count of [0, 1, 3, 12, 75]) {
      const route = `/ar/design-layout?page=${view}&count=${count}`;
      expect((await page.goto(route)).status(), route).toBe(200);
      const fixture = page.locator("[data-density-preview]");
      await expect(fixture).toHaveAttribute("data-record-count", String(count));
      await expect(fixture.locator(selector)).toHaveCount(
        view === "home" ? Math.min(count, 3) : count,
      );
      if (count === 0)
        await expect(fixture.locator(".page-empty")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        route,
      ).toBe(320);
    }
  }
  await page.goto("/en/design-layout?page=home&count=3");
  await expect(page.locator(".project-cover")).toHaveCount(1);
  await page.goto("/en/design-layout?page=home&count=75");
  await expect(page.locator(".expertise-group")).toHaveCount(3);
  await expect(page.locator(".research-preview li")).toHaveCount(4);
  await expect(page.locator(".research-preview .research-index")).toHaveCount(
    4,
  );
  await expect(page.locator(".credential-list li")).toHaveCount(4);
  await expect(page.locator(".journey-preview li")).toHaveCount(3);
  await page.goto("/en/design-layout?page=journey&count=12");
  const periods = page.locator(".journey-period");
  await expect(periods.first()).toHaveText("2026");
  await expect(periods.last()).toHaveText("2024");
  await page.goto("/tr/design-layout?page=projects&count=75");
  await page.getByRole("searchbox").fill("SignalPipelineConfiguration");
  await expect(page.locator(".project-index-item")).toHaveCount(37);
  await page.locator("select[name=count]").selectOption("1");
  await page.getByRole("button", { name: "Yerleşimi önizle" }).click();
  await expect(page.locator("[data-density-preview]")).toHaveAttribute(
    "data-record-count",
    "1",
  );
});

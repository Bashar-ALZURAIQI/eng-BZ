import { mkdir } from "node:fs/promises";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const locales = [
  { code: "en", dir: "ltr" },
  { code: "ar", dir: "rtl" },
  { code: "tr", dir: "ltr" },
];
const routes = [
  "",
  "/about",
  "/projects",
  "/research",
  "/credentials",
  "/journey",
  "/contact",
];
const evidence = "test-results/phase02-evidence";

async function verifyLayout(page, direction) {
  await expect(page.locator("html")).toHaveAttribute("dir", direction);
  await expect(
    page.getByRole("main").getByRole("heading", { level: 1 }),
  ).toHaveCount(1);
  const bounds = await page.evaluate(() => {
    const { clientWidth, scrollWidth } = document.documentElement;
    const outside =
      scrollWidth > clientWidth
        ? [...document.querySelectorAll("main *, header *, footer *")]
            .filter((element) => {
              const { left, right, width } = element.getBoundingClientRect();
              return width && (left < -1 || right > clientWidth + 1);
            })
            .slice(0, 8)
            .map((element) => element.getAttribute("class") || element.tagName)
        : [];
    return { clientWidth, scrollWidth, outside };
  });
  expect(
    bounds.scrollWidth,
    `${new URL(page.url()).pathname} at ${bounds.clientWidth}px (${bounds.outside.join(", ")})`,
  ).toBeLessThanOrEqual(bounds.clientWidth);
}

for (const { code, dir } of locales) {
  test(`public navigation, locale metadata and layout in ${code}`, async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const route of routes) {
      const path = `/${code}${route}`;
      expect((await page.goto(path)).status(), path).toBe(200);
      await verifyLayout(page, dir);
      const navigation = page.locator("header .primary-nav nav:visible");
      await expect(navigation.getByRole("link")).toHaveCount(7);
      await expect(navigation.locator('[aria-current="page"]')).toHaveAttribute(
        "href",
        path,
      );
      await expect(page.locator("html")).toHaveAttribute("lang", code);
      expect(
        await page.locator('link[rel="canonical"]').getAttribute("href"),
      ).toMatch(new RegExp(`${path}$`));
      for (const { code: language } of locales) {
        expect(
          await page
            .locator(`link[rel="alternate"][hreflang="${language}"]`)
            .getAttribute("href"),
        ).toMatch(new RegExp(`/${language}${route}$`));
      }
    }
    await page.setViewportSize({ width: 320, height: 820 });
    for (const route of routes) {
      await page.goto(`/${code}${route}`);
      await verifyLayout(page, dir);
    }

    await page.goto(`/${code}`);
    await page.keyboard.press("Tab");
    const skip = page.locator(".skip-link");
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    const menu = page.locator("header .primary-nav summary");
    await menu.focus();
    await page.keyboard.press("Enter");
    await expect(
      page.locator("header .primary-nav details nav").getByRole("link"),
    ).toHaveCount(7);
    await expect(page.locator("header .primary-nav details")).toHaveAttribute(
      "open",
      "",
    );
    expect(errors).toEqual([]);
  });
}

test("synthetic examples exercise project discovery, skill evidence and Journey filters", async ({
  page,
}) => {
  await page.goto("/en/design-content");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "synthetic content",
  );
  const projects = page.getByRole("region", { name: "Project index" });
  await expect(projects.getByRole("article")).toHaveCount(2);
  await projects.getByRole("searchbox").fill("Layout");
  await expect(projects.getByRole("article")).toHaveCount(1);
  await projects
    .getByRole("combobox", { name: "Technology", exact: true })
    .selectOption("TypeScript");
  await expect(projects.getByRole("article")).toHaveCount(0);
  await projects.getByRole("button", { name: "Clear filters" }).first().click();
  await expect(projects.getByRole("article")).toHaveCount(2);
  await projects
    .getByRole("combobox", { name: "Category", exact: true })
    .selectOption("software-systems");
  await expect(projects.getByRole("article")).toHaveCount(1);

  const skill = page.locator("summary", { hasText: "TypeScript" });
  await skill.focus();
  await page.keyboard.press("Enter");
  await expect(
    skill.locator("..").getByRole("link", { name: "Signal sandbox" }),
  ).toBeVisible();

  const timeline = page.getByRole("region", { name: "Timeline" });
  await timeline
    .getByRole("combobox", { name: "Year", exact: true })
    .selectOption("2025");
  await expect(timeline.locator(".journey-timeline li")).toHaveCount(1);
  await timeline
    .getByRole("combobox", { name: "Organization", exact: true })
    .selectOption("Lab A");
  await expect(timeline.locator(".journey-timeline li")).toHaveCount(0);
  await timeline.getByRole("button", { name: "Clear filters" }).first().click();
  await expect(timeline.locator(".journey-timeline li")).toHaveCount(2);
});

test("Arabic and Turkish case studies keep exact language and shared metadata", async ({
  page,
}) => {
  await page.goto("/ar/projects/example-case-study");
  await verifyLayout(page, "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "مختبر الإشارات",
  );
  await expect(
    page.getByText("Synthetic data for reviewing the public interface.", {
      exact: true,
    }),
  ).toHaveCount(0);
  const rich = page.locator(".rich-content");
  await expect(rich.getByRole("table")).toBeVisible();
  await expect(rich.getByRole("img", { name: "نموذج لرمز BZ" })).toBeVisible();
  await expect(rich.locator("pre")).toHaveAttribute("dir", "ltr");
  await expect(rich.locator("blockquote")).toBeVisible();
  await page
    .locator("header .header-controls nav:visible")
    .getByRole("link", { name: "Türkçe" })
    .click();
  await expect(page).toHaveURL(/\/tr\/projects\/example-case-study$/);
  await verifyLayout(page, "ltr");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Sinyal deneme alanı",
  );
  await expect(
    page.getByText("Synthetic data for reviewing the public interface.", {
      exact: true,
    }),
  ).toHaveCount(0);
});

test("targeted accessibility checks and sanitized visual evidence", async ({
  page,
}) => {
  await mkdir(evidence, { recursive: true });
  const views = [
    { file: "en-home-desktop-dark", route: "/en", width: 1440, theme: "dark" },
    {
      file: "en-projects-desktop-light",
      route: "/en/projects",
      width: 1440,
      theme: "light",
    },
    { file: "ar-home-mobile-dark", route: "/ar", width: 390, theme: "dark" },
    {
      file: "ar-case-study-desktop",
      route: "/ar/projects/example-case-study",
      width: 1440,
      theme: "dark",
    },
    {
      file: "tr-about-desktop",
      route: "/tr/about",
      width: 1440,
      theme: "light",
    },
    {
      file: "tr-contact-mobile",
      route: "/tr/contact",
      width: 390,
      theme: "light",
    },
    {
      file: "en-content-preview",
      route: "/en/design-content",
      width: 1440,
      theme: "dark",
    },
  ];
  for (const { file, route, width, theme } of views) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(route);
    const themeSelect = page.locator("header .theme-control select");
    await themeSelect.selectOption(theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.reload();
    await expect(themeSelect).toHaveValue(theme);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      results.violations.map(({ id, nodes }) => ({
        id,
        targets: nodes.map(({ target }) => target),
      })),
      route,
    ).toEqual([]);
    await page.screenshot({
      path: `${evidence}/${file}.png`,
      fullPage: true,
      animations: "disabled",
    });
  }
});

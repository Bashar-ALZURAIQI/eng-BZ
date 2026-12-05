import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const locales = ["en", "ar", "tr"];
const approvedFamilies = [
  "Cairo Variable",
  "Tajawal",
  "Space Grotesk Variable",
  "Plus Jakarta Sans Variable",
];

function ratio(value) {
  return Number.parseFloat(value);
}

async function computed(page, selector, property) {
  return page
    .locator(selector)
    .first()
    .evaluate(
      (element, name) => getComputedStyle(element).getPropertyValue(name),
      property,
    );
}

for (const locale of locales) {
  test(`approved locale typography and local font delivery in ${locale}`, async ({
    page,
  }) => {
    const fontRequests = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      // Next's development indicator has its own font outside the site UI.
      if (
        /\.woff2?$/.test(url.pathname) &&
        !url.pathname.endsWith("/geist-latin.woff2")
      )
        fontRequests.push(url.href);
    });
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(`/${locale}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const titleFamily = await computed(page, ".hero-title", "font-family");
    const bodyFamily = await computed(page, ".hero-summary", "font-family");
    if (locale === "ar") {
      expect(titleFamily).toContain("Cairo Variable");
      expect(bodyFamily).toContain("Tajawal");
    } else {
      expect(titleFamily).toContain("Space Grotesk Variable");
      expect(bodyFamily).toContain("Plus Jakarta Sans Variable");
    }

    const titleSize = ratio(await computed(page, ".hero-title", "font-size"));
    const titleLine = ratio(await computed(page, ".hero-title", "line-height"));
    expect(titleSize).toBeGreaterThanOrEqual(40);
    expect(titleSize).toBeLessThanOrEqual(80);
    if (locale === "ar") {
      expect(titleLine / titleSize).toBeGreaterThanOrEqual(1.2);
      expect(await computed(page, ".hero-title", "letter-spacing")).toBe(
        "normal",
      );
      expect(await computed(page, ".hero-title", "text-transform")).toBe(
        "none",
      );
    }

    const requested = fontRequests.join(" ");
    const allowed =
      locale === "ar"
        ? /cairo-arabic|tajawal-arabic/i
        : /space-grotesk-latin|plus-jakarta-sans-latin/i;
    expect(requested).toMatch(allowed);
    expect(fontRequests.filter((url) => !allowed.test(url))).toEqual([]);
    expect(
      fontRequests.every((url) => url.startsWith("http://127.0.0.1:3000/")),
    ).toBe(true);
    expect(await computed(page, ".hero-title", "font-family")).toMatch(
      new RegExp(
        approvedFamilies.map((family) => family.replace(/ /g, "\\s")).join("|"),
        "i",
      ),
    );
  });
}

test("public layout stays inside the viewport across supported widths", async ({
  page,
}) => {
  test.setTimeout(300000);
  const routes = [
    "",
    "/about",
    "/projects",
    "/research",
    "/credentials",
    "/journey",
    "/contact",
  ];
  for (const width of [320, 360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const locale of locales) {
      for (const route of routes) {
        const response = await page.goto(`/${locale}${route}`, {
          waitUntil: "domcontentloaded",
        });
        expect(response.status()).toBe(200);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        expect(
          overflow,
          `${locale}${route || "/"} at ${width}px`,
        ).toBeLessThanOrEqual(1);
      }
    }
  }
});

test("mobile navigation and language menu remain keyboard reachable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ar", { waitUntil: "networkidle" });
  const menu = page.locator("header .primary-nav summary");
  await menu.focus();
  await page.keyboard.press("Enter");
  const nav = page.locator("header .primary-nav details nav");
  await expect(nav.getByRole("link")).toHaveCount(7);
  await expect(nav.getByRole("link", { name: "المشاريع" })).toBeVisible();
  await page.keyboard.press("Enter");

  const languages = page.locator("header .language-compact summary");
  await languages.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.locator("header .language-compact details nav").getByRole("link"),
  ).toHaveCount(3);
});

test("theme preference persists and both themes keep typography readable", async ({
  page,
}) => {
  for (const theme of ["dark", "light"]) {
    await page.goto("/en", { waitUntil: "networkidle" });
    await page.locator("header .theme-control select").selectOption(theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("header .theme-control select")).toHaveValue(
      theme,
    );
    expect(
      ratio(await computed(page, ".hero-title", "font-size")),
    ).toBeGreaterThanOrEqual(40);
  }
});

test("Turkish glyph coverage and exact-language interface copy", async ({
  page,
}) => {
  await page.goto("/tr", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  expect(
    await page.evaluate(() =>
      document.fonts.check('600 16px "Space Grotesk Variable"', "ğüşıöçİĞÜŞÖÇ"),
    ),
  ).toBe(true);
  // Verify the selected fonts actually supply the Turkish glyphs via Chromium,
  // rather than relying on the face being defined or a system fallback.
  const glyphs = "ğüşıöçİĞÜŞÖÇ";
  for (const selector of [".hero-title", ".hero-summary"]) {
    await page.locator(selector).evaluate((el, sample) => {
      el.textContent = sample;
    }, glyphs);
  }
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  for (const [selector, expected] of [
    [".hero-title", /Space Grotesk/i],
    [".hero-summary", /Plus Jakarta Sans/i],
  ]) {
    const { nodeId } = await cdp.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector,
    });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    expect(fonts.length).toBeGreaterThan(0);
    expect(
      fonts.every(
        ({ familyName, isCustomFont }) =>
          isCustomFont && expected.test(familyName),
      ),
    ).toBe(true);
  }
  await cdp.detach();
  expect(
    await page.evaluate(() =>
      document.fonts.check(
        '400 16px "Plus Jakarta Sans Variable"',
        "ğüşıöçİĞÜŞÖÇ",
      ),
    ),
  ).toBe(true);
  await expect(page.getByText("Explore My Work", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page
      .getByText("Bilgisayar mühendisliği öğrencisi", { exact: false })
      .first(),
  ).toBeVisible();

  await page.goto("/ar", { waitUntil: "networkidle" });
  await expect(page.getByText("Explore My Work", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByText("طالب هندسة حاسوب", { exact: false }).first(),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.dir)).toBe("rtl");
});

test("localized public pages and the rich case study pass contrasting theme checks", async ({
  page,
}) => {
  const views = [
    ["/en", "dark", 1440],
    ["/en/contact", "light", 390],
    ["/ar", "light", 390],
    ["/ar/research", "dark", 1440],
    ["/tr", "dark", 390],
    ["/tr/credentials", "light", 1440],
    ["/ar/projects/example-case-study", "light", 320],
  ];
  for (const [path, theme, width] of views) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path);
    await page.locator(".theme-control select").selectOption(theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      violations.map(({ id, nodes }) => [
        id,
        nodes.map(({ target }) => target),
      ]),
      path,
    ).toEqual([]);
  }
  const rich = page.locator(".rich-content");
  await expect(rich.locator("figure figcaption")).toBeVisible();
  await expect(rich.locator("ul, ol")).toHaveCount(2);
  await expect(rich.locator("blockquote")).toBeVisible();
  await expect(rich.locator("table caption")).toBeVisible();
  await expect(rich.locator("pre")).toHaveAttribute("dir", "ltr");
  await rich.locator("pre").focus();
  await expect(rich.locator("pre")).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

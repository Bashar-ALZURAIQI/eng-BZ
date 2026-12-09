import { mkdir } from "node:fs/promises";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { selectTheme } from "./helpers.mjs";

const evidence = "test-results/phase03-evidence";
const widths = [320, 360, 390, 768, 1024, 1440, 1920];

test("motion remains readable across seven widths and all three locales", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  for (const locale of ["en", "ar", "tr"]) {
    await page.goto(`/${locale}`);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("html")).toHaveAttribute(
      "dir",
      locale === "ar" ? "rtl" : "ltr",
    );
    await expect(page.locator(".portrait-scenery")).toHaveAttribute(
      "data-running",
      "true",
    );
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow, `${locale} ${width}px`).toBeLessThanOrEqual(0);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator(".portrait")).toBeVisible();
    }
  }
  expect(errors).toEqual([]);
});

test("touch keeps the network within the mobile budget and omits pointer tracking", async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:3000",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
    reducedMotion: "no-preference",
  });
  try {
    const page = await context.newPage();
    await page.goto("/ar");
    const scene = page.locator(".motion-scene");
    const canvas = scene.locator("canvas");
    await expect(canvas).toHaveAttribute("data-fps-cap", "30");
    const count = Number(await canvas.getAttribute("data-particles"));
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(12);
    expect(
      await canvas.evaluate((element) => element.width / element.clientWidth),
    ).toBe(1);
    await page.touchscreen.tap(3, 150);
    expect(
      await scene.evaluate((element) =>
        element.style.getPropertyValue("--pointer-x"),
      ),
    ).toBe("");
  } finally {
    await context.close();
  }
});

test("development controls use the actual preview and the intro can be skipped", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/en/design-motion");
  const preview = page.locator(".motion-showcase-preview");
  const scene = preview.locator(".motion-scene");
  await scene.scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-running", "true");
  await page.getByLabel("Preview theme").selectOption("light");
  await expect(preview).toHaveAttribute("data-demo-theme", "light");
  await page.getByLabel("Page preset").selectOption("research");
  await expect(scene.locator(".motion-neural")).toHaveCount(1);
  await page.getByLabel("Neural geometry").uncheck();
  await expect(scene.locator(".motion-neural")).toHaveCount(0);
  await page.getByRole("slider", { name: "Intensity" }).fill("0.78");
  await page.getByRole("slider", { name: "Speed" }).fill("0.85");
  await page.getByRole("slider", { name: "Density" }).fill("0.42");
  expect(
    await scene.evaluate((element) =>
      element.style.getPropertyValue("--scene-intensity"),
    ),
  ).toBe("0.78");
  expect(
    await scene.evaluate((element) =>
      element.style.getPropertyValue("--scene-speed"),
    ),
  ).toBe("0.85");
  await page.getByLabel("Simulate mobile").check();
  await page.getByLabel("Mobile behavior").selectOption("static");
  await page.getByLabel("Static fallback").selectOption("grid");
  await expect(preview).toHaveAttribute("data-simulate-mobile", "true");
  await expect(scene).toHaveAttribute("data-level", "reduced");
  await expect(scene.locator("canvas")).toHaveCount(0);
  await expect(scene.locator(".motion-grid")).toHaveCount(1);
  await page.getByRole("button", { name: "Restore preset" }).click();
  await expect(scene).toHaveAttribute("data-level", "full");
  await page.getByLabel("Enable preview motion").uncheck();
  await expect(scene).toHaveAttribute("data-level", "off");
  await expect(preview.locator(".portrait-scenery")).toHaveAttribute(
    "data-running",
    "false",
  );
  await page.getByLabel("Enable preview motion").check();
  const play = page.getByRole("button", { name: "Play intro" });
  await play.click();
  await page.getByRole("button", { name: "Skip intro" }).click();
  await expect(play).toBeFocused();
  await expect(preview.locator(".signature-intro")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await play.click();
  await expect(preview.locator(".signature-intro")).toHaveCount(0);
  for (const [locale, name] of [
    ["ar", "إعداد الصفحة"],
    ["tr", "Sayfa ön ayarı"],
  ]) {
    expect((await page.goto(`/${locale}/design-motion`)).status()).toBe(200);
    await expect(page.getByLabel(name)).toBeVisible();
  }
});

const views = [
  ["en-home-dark", "/en", 1440, "dark"],
  ["en-home-light", "/en", 1440, "light"],
  ["ar-home-dark", "/ar", 1440, "dark"],
  ["tr-home", "/tr", 1440, "light"],
  ["en-home-mobile", "/en", 390, "dark"],
  ["ar-home-mobile", "/ar", 390, "light"],
  ["projects", "/en/projects", 1440, "dark"],
  ["research", "/en/research", 1440, "dark"],
  ["credentials", "/en/credentials", 1440, "dark"],
  ["journey", "/en/journey", 1440, "dark"],
  ["contact", "/en/contact", 1440, "dark"],
  ["showcase", "/en/design-motion", 1440, "dark"],
  ["motion-off", "/en", 1440, "dark", "off"],
  ["system-reduced", "/en", 1440, "dark", "reduce"],
];
const audited = [
  "en-home-dark",
  "ar-home-mobile",
  "tr-home",
  "showcase",
  "motion-off",
  "system-reduced",
];

test("Arabic mobile text keeps contrast during and after entrance motion and a theme change", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => localStorage.setItem("eng-bz-theme", "dark"));
  await page.goto("/ar");
  const action = page.locator(".hero-actions .ui-button--primary");
  await expect(action).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".motion-route-entry")).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));

  const entrance = await action.evaluate((button) => {
    const line = document.querySelector(".motion-route-entry");
    const arrival = line.getAnimations()[0];
    arrival.pause();
    arrival.currentTime = 100;
    void getComputedStyle(button).color;
    document.documentElement.dataset.theme = "light";
    void getComputedStyle(button).color;
    const transitions = button.getAnimations().filter((animation) => {
      return ["color", "background-color"].includes(
        animation.transitionProperty,
      );
    });
    transitions.forEach((transition) => transition.pause());

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    function luminance(color) {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const rgb = Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3));
      const [r, g, b] = rgb.map((channel) => {
        const value = channel / 255;
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const ratios = [];
    for (const progress of [
      0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1,
    ]) {
      for (const transition of transitions)
        transition.currentTime =
          transition.effect.getTiming().duration * progress;
      const style = getComputedStyle(button);
      const foreground = luminance(style.color);
      const background = luminance(style.backgroundColor);
      ratios.push(
        (Math.max(foreground, background) + 0.05) /
          (Math.min(foreground, background) + 0.05),
      );
    }
    return { time: arrival.currentTime, minimumContrast: Math.min(...ratios) };
  });
  expect(entrance.time).toBe(100);
  expect(entrance.minimumContrast).toBeGreaterThanOrEqual(4.5);

  async function violations() {
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    return results.violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map(({ target }) => target),
    }));
  }
  expect(await violations(), "during entrance and theme change").toEqual([]);
  await page.evaluate(() => {
    for (const selector of [
      ".motion-route-entry",
      ".hero-actions .ui-button--primary",
    ])
      document
        .querySelector(selector)
        .getAnimations()
        .forEach((animation) => animation.finish());
  });
  expect(await violations(), "after entrance and theme change").toEqual([]);
});

test("active and static views pass targeted axe checks and capture visual evidence", async ({
  page,
}) => {
  test.setTimeout(150000);
  await mkdir(evidence, { recursive: true });
  for (const [name, route, width, theme, preference] of views) {
    await page.setViewportSize({
      width,
      height: name === "showcase" ? 1200 : 900,
    });
    await page.emulateMedia({
      reducedMotion: preference === "reduce" ? "reduce" : "no-preference",
    });
    await page.goto(route);
    await selectTheme(page, theme);
    if (preference === "off") {
      await page.locator(".motion-settings summary").click();
      await page.getByLabel("Animation preference").selectOption("off");
      await page.locator(".motion-settings summary").click();
    }
    const scene = page.locator(".motion-scene");
    await expect(scene).toHaveAttribute(
      "data-level",
      preference === "off"
        ? "off"
        : preference === "reduce"
          ? "reduced"
          : "full",
    );
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    if (audited.includes(name)) {
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        results.violations.map(({ id, nodes }) => ({
          id,
          targets: nodes.map(({ target }) => target),
        })),
        name,
      ).toEqual([]);
    }
    await page.screenshot({
      path: `${evidence}/${name}.png`,
      fullPage: true,
      style: "nextjs-portal{visibility:hidden}",
    });
    if (preference === "off") {
      await page.locator(".motion-settings summary").click();
      await page.getByLabel("Animation preference").selectOption("system");
    }
  }
});

test("captures a short local engineering motion recording on request", async ({
  browser,
}) => {
  test.skip(
    process.env.ENG_BZ_RECORD_MOTION !== "1",
    "Local visual evidence only.",
  );
  await mkdir(evidence, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "no-preference",
    recordVideo: {
      dir: "test-results/browser",
      size: { width: 960, height: 600 },
    },
  });
  const page = await context.newPage();
  const video = page.video();
  try {
    await page.goto("http://127.0.0.1:3000/en");
    await page.addStyleTag({ content: "nextjs-portal{visibility:hidden}" });
    await expect(page.locator(".motion-scene canvas")).toHaveAttribute(
      "data-particles",
      /\d+/,
    );
    await page.mouse.move(1050, 300, { steps: 45 });
    await page.mouse.move(870, 480, { steps: 45 });
    await page.locator(".motion-settings summary").click();
    await page.getByLabel("Animation preference").selectOption("off");
    await expect(page.locator(".motion-scene")).toHaveAttribute(
      "data-level",
      "off",
    );
  } finally {
    await context.close();
  }
  await video.saveAs(`${evidence}/home-motion.webm`);
});

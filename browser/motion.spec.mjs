import { expect, test } from "@playwright/test";

test("localized motion settings persist and can stop existing micro-interactions", async ({
  page,
}) => {
  for (const [locale, label, preference] of [
    ["en", "Motion settings", "Animation preference"],
    ["ar", "إعدادات الحركة", "تفضيل الحركة"],
    ["tr", "Hareket ayarları", "Animasyon tercihi"],
  ]) {
    await page.goto(`/${locale}`);
    const trigger = page.locator(".motion-settings summary");
    await expect(trigger).toHaveAccessibleName(label);
    await trigger.focus();
    await page.keyboard.press("Enter");
    const select = page.getByRole("combobox", {
      name: preference,
      exact: true,
    });
    await select.selectOption("off");
    await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
    const duration = await page
      .locator("html")
      .evaluate((element) =>
        getComputedStyle(element).getPropertyValue("--duration-fast").trim(),
      );
    expect(duration).toMatch(/^0m?s$/);
  }
});

test("route presets suspend offscreen, when hidden, and when the system reduces motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const listeners = new Set();
    const add = window.addEventListener.bind(window);
    const remove = window.removeEventListener.bind(window);
    window.countPointerListeners = () => listeners.size;
    window.addEventListener = (type, callback, options) => {
      if (type === "pointermove") listeners.add(callback);
      add(type, callback, options);
    };
    window.removeEventListener = (type, callback, options) => {
      if (type === "pointermove") listeners.delete(callback);
      remove(type, callback, options);
    };
  });
  await page.goto("/en");
  const scene = page.locator(".motion-scene");
  await expect(scene).toHaveAttribute("data-preset", "home");
  await expect(scene).toHaveAttribute("data-running", "true");
  const canvas = scene.locator("canvas");
  await expect(canvas).toHaveAttribute("data-particles", /\d+/);
  expect(Number(await canvas.getAttribute("data-particles"))).toBeGreaterThan(
    0,
  );
  expect(
    Number(await canvas.getAttribute("data-particles")),
  ).toBeLessThanOrEqual(26);
  const pointerListeners = () =>
    page.evaluate(() => window.countPointerListeners());
  const activeListeners = await pointerListeners();
  await page.mouse.move(900, 300);
  await expect
    .poll(() =>
      scene.evaluate((element) =>
        element.style.getPropertyValue("--pointer-x"),
      ),
    )
    .not.toBe("");

  const setHidden = (hidden) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => value,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await setHidden(true);
  await expect(scene).toHaveAttribute("data-running", "false");
  await expect(canvas).toHaveCount(0);
  await expect.poll(pointerListeners).toBeLessThan(activeListeners);
  await expect
    .poll(() =>
      scene.evaluate((element) =>
        element.style.getPropertyValue("--pointer-x"),
      ),
    )
    .toBe("");
  await setHidden(false);
  await expect(scene).toHaveAttribute("data-running", "true");
  await scene.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(scene).toHaveAttribute("data-running", "false");
  await expect(canvas).toHaveCount(0);
  await scene.evaluate(() => window.scrollTo(0, 0));
  await expect(scene).toHaveAttribute("data-running", "true");
  await expect(canvas).toHaveAttribute("data-particles", /\d+/);
  await expect.poll(pointerListeners).toBe(activeListeners);

  await page.locator(".motion-settings summary").click();
  await page
    .getByRole("combobox", { name: "Animation preference" })
    .selectOption("full");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(scene).toHaveAttribute("data-level", "reduced");
  await expect(scene).toHaveAttribute("data-running", "false");
  await expect(canvas).toHaveCount(0);
  await expect(page.locator(".motion-route-entry")).toHaveCount(0);
});

test("all navigation groups use their own presets and native history stays available", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/en");
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  const scene = page.locator(".motion-scene");
  for (const group of [
    "about",
    "projects",
    "research",
    "credentials",
    "journey",
    "contact",
  ]) {
    await nav.locator(`a[href="/en/${group}"]`).click();
    await expect(scene).toHaveAttribute("data-preset", group);
    await expect(page.locator("main h1")).toBeVisible();
  }
  await page.goBack();
  await expect(scene).toHaveAttribute("data-preset", "journey");
  await page.goForward();
  await expect(scene).toHaveAttribute("data-preset", "contact");
  await page.goto("/ar/projects/example-case-study");
  await expect(scene).toHaveAttribute("data-preset", "quiet");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

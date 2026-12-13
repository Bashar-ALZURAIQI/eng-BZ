import assert from "node:assert/strict";
import { expect } from "@playwright/test";

export async function exerciseAdminWorkspace(page, origin) {
  const original = page.viewportSize();
  try {
    for (const [locale, width] of [
      ["en", 1024],
      ["ar", 1280],
      ["tr", 1440],
      ["en", 1920],
    ]) {
      await page.setViewportSize({ width, height: 560 });
      await page.goto(`${origin}/${locale}/owner/admin/settings`);
      const main = page.locator(".admin-main");
      const sidebar = page.locator(".admin-navigation-desktop");
      const header = page.locator(".admin-topbar");
      await expect(sidebar).toBeVisible();
      const headerTop = (await header.boundingBox()).y;
      await sidebar.hover();
      await page.mouse.wheel(0, 300);
      await expect
        .poll(() => sidebar.evaluate((node) => node.scrollTop))
        .toBeGreaterThan(0);
      assert.equal(await main.evaluate((node) => node.scrollTop), 0);
      const sidebarTop = await sidebar.evaluate((node) => node.scrollTop);
      await main.evaluate((node) => {
        const spacer = document.createElement("div");
        spacer.style.height = "120vh";
        spacer.setAttribute("aria-hidden", "true");
        node.append(spacer);
      });
      await main.hover();
      await page.mouse.wheel(0, 400);
      await expect
        .poll(() => main.evaluate((node) => node.scrollTop))
        .toBeGreaterThan(0);
      assert.equal(
        await sidebar.evaluate((node) => node.scrollTop),
        sidebarTop,
      );
      assert.equal((await header.boundingBox()).y, headerTop);
      assert.equal(await page.evaluate(() => window.scrollY), 0);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    for (const [locale, width] of [
      ["ar", 360],
      ["tr", 390],
      ["en", 768],
    ]) {
      await page.setViewportSize({ width, height: 720 });
      await page.goto(`${origin}/${locale}/owner/admin/settings`);
      const trigger = page.locator(".admin-mobile-navigation > button");
      await trigger.focus();
      await page.keyboard.press("Enter");
      const drawer = page.locator("#admin-mobile-drawer");
      await expect(drawer).toBeVisible();
      const search = drawer.getByRole("searchbox");
      await search.fill("GitHub");
      await expect(drawer.getByRole("link")).toHaveCount(1);
      assert.equal(
        await page.evaluate(
          () => getComputedStyle(document.documentElement).overflowY,
        ),
        "hidden",
      );
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.keyboard.press("Escape");
      await expect(drawer).toBeHidden();
      await expect(trigger).toBeFocused();
    }
    await exerciseStudioScrolling(page, origin);
    await page.setViewportSize({ width: 390, height: 740 });
    await page.goto(`${origin}/en/owner/admin/cv?layout=table`);
    const cvMain = page.locator(".admin-main");
    await expect(cvMain).toBeVisible();
    assert.ok(
      await cvMain.evaluate((main) => main.scrollWidth <= main.clientWidth),
      "The CV table must not widen the mobile workspace",
    );
    console.log(
      "Authenticated admin workspace verified all seven viewport widths, independent scroll, modal navigation and RTL/LTR.",
    );
  } finally {
    if (original) await page.setViewportSize(original);
  }
}

async function exerciseStudioScrolling(page, origin) {
  for (const [route, singleView] of [
    ["seo", "Edit"],
    ["contact", "Inbox only"],
    ["card", "Editor only"],
  ]) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${origin}/en/owner/admin/${route}`);
    await page.getByRole("button", { name: "Split view", exact: true }).click();
    const split = page.locator("[data-workspace-split-scroll]");
    await expect(split).toBeVisible();
    assert.deepEqual(
      await split.evaluate((region) =>
        [...region.children]
          .filter((pane) => !pane.hidden)
          .map((pane) => getComputedStyle(pane).overflowY),
      ),
      ["auto", "auto"],
    );
    await page.getByRole("button", { name: singleView, exact: true }).click();
    await expect(split).toHaveCount(0);
    await page.getByRole("button", { name: "Split view", exact: true }).click();
    await page.setViewportSize({ width: 1280, height: 300 });
    await expect(split).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 740 });
    await expect(split).toHaveCount(0);
  }
}

export async function exerciseAdminThemeMatrix(page, origin) {
  const original = page.viewportSize();
  const originalTheme = await page.evaluate(() =>
    localStorage.getItem("eng-bz-theme"),
  );
  try {
    for (const [theme, scheme] of [
      ["light", "light"],
      ["dark", "dark"],
      ["system", "light"],
      ["system", "dark"],
    ]) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.evaluate(
        (value) => localStorage.setItem("eng-bz-theme", value),
        theme,
      );
      for (const [locale, direction] of [
        ["en", "ltr"],
        ["ar", "rtl"],
        ["tr", "ltr"],
      ]) {
        for (const width of [360, 390, 768, 1024, 1280, 1440, 1920]) {
          await page.setViewportSize({ width, height: 720 });
          await page.goto(`${origin}/${locale}/owner/admin/settings`, {
            waitUntil: "domcontentloaded",
          });
          await expect(page.locator("html")).toHaveAttribute(
            "data-theme",
            theme,
          );
          await expect(page.locator("html")).toHaveAttribute("dir", direction);
          await expect(page.locator(".admin-topbar")).toBeVisible();
          const rendered = await page.evaluate(() => ({
            fits: document.documentElement.scrollWidth <= innerWidth,
            scheme: getComputedStyle(document.documentElement).colorScheme,
          }));
          assert.ok(rendered.fits);
          assert.equal(rendered.scheme, scheme);
        }
      }
    }
    console.log(
      "Authenticated workspace passed 84 locale, theme and width combinations.",
    );
  } finally {
    if (original) await page.setViewportSize(original);
    await page.emulateMedia({ colorScheme: null });
    await page.evaluate((value) => {
      if (value === null) localStorage.removeItem("eng-bz-theme");
      else localStorage.setItem("eng-bz-theme", value);
    }, originalTheme);
  }
}

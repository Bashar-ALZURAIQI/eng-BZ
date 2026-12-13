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
    console.log(
      "Authenticated admin workspace verified all seven viewport widths, independent scroll, modal navigation and RTL/LTR.",
    );
  } finally {
    if (original) await page.setViewportSize(original);
  }
}

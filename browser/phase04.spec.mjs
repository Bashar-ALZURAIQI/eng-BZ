import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { selectTheme, themeChoice } from "./helpers.mjs";

const localized = {
  en: {
    label: "Appearance",
    themes: { dark: "Dark", light: "Light", system: "System" },
  },
  ar: {
    label: "المظهر",
    themes: { dark: "داكن", light: "فاتح", system: "النظام" },
  },
  tr: {
    label: "Görünüm",
    themes: { dark: "Koyu", light: "Açık", system: "Sistem" },
  },
};

const widths = [320, 390, 768, 1024, 1440, 1920];

test("the compact theme control stays accessible in three locales and six widths", async ({
  page,
}) => {
  for (const locale of ["en", "ar", "tr"]) {
    const copy = localized[locale];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${locale}`);
      const control = page.locator("header .theme-control");
      const summary = control.locator("summary");
      await expect(control.locator("select")).toHaveCount(0);
      await expect(summary).toBeVisible();
      await expect(summary).toHaveAttribute(
        "aria-label",
        `${copy.label}: ${copy.themes.dark}`,
      );
      await expect(summary.locator("svg")).toHaveCount(1);
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
        `${locale} ${width}px`,
      ).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(`/${locale}`);
    const control = page.locator("header .theme-control");
    await control.locator("summary").click();
    await expect(control).toHaveAttribute("open", "");
    for (const theme of ["dark", "light", "system"]) {
      const option = control.locator(
        `.theme-option[data-theme-value="${theme}"]`,
      );
      await expect(option).toContainText(copy.themes[theme]);
      await expect(themeChoice(page, theme)).toHaveCount(1);
    }
    await expect(themeChoice(page, "dark")).toBeChecked();
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      violations.map(({ id }) => id),
      locale,
    ).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(control).not.toHaveAttribute("open", "");
    await expect(control.locator("summary")).toBeFocused();
  }
});

test("theme selection persists and the system option follows the OS preference", async ({
  page,
}) => {
  await page.goto("/en");
  await selectTheme(page, "light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(themeChoice(page, "light")).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await selectTheme(page, "system");
  await page.emulateMedia({ colorScheme: "light" });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "system");
  const light = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  const dark = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  expect(light).not.toBe(dark);
});

test("the theme menu supports keyboard selection and Escape", async ({
  page,
}) => {
  await page.goto("/en");
  const control = page.locator("header .theme-control");
  const summary = control.locator("summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(control).toHaveAttribute("open", "");
  await themeChoice(page, "dark").focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(themeChoice(page, "light")).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(control).not.toHaveAttribute("open", "");
  await expect(summary).toBeFocused();
});

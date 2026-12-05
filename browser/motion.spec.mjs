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

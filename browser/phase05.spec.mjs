import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ownerCopy } from "../src/lib/owner/copy.ts";
import { selectTheme } from "./helpers.mjs";

test("owner pages fail closed when disabled and preserve EN, Arabic RTL, TR and CSP", async ({
  page,
  request,
}) => {
  const violations = [];
  page.on("console", (message) => {
    if (
      message.text().includes("Content Security Policy") &&
      message.type() === "error"
    )
      violations.push(message.text());
  });
  const api = await request.get("/api/owner/session");
  expect(api.status()).toBe(503);
  expect(await api.json()).toEqual({ status: "unavailable" });
  expect(api.headers()["cache-control"]).toContain("private, no-store");
  for (const [locale, copy] of Object.entries(ownerCopy)) {
    await page.setViewportSize({
      width: locale === "en" ? 1440 : 320,
      height: 800,
    });
    const response = await page.goto(`/${locale}/owner/security`);
    await expect(page).toHaveURL(new RegExp(`/${locale}/owner/sign-in$`));
    await expect(
      page.getByRole("heading", { name: copy.signIn, exact: true }),
    ).toBeVisible();
    await expect(page.getByText(copy.unavailable)).toBeVisible();
    await expect(page.getByRole("button", { name: copy.proceed })).toHaveCount(
      0,
    );
    await expect(page.locator("html")).toHaveAttribute(
      "dir",
      locale === "ar" ? "rtl" : "ltr",
    );
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(response.headers()["x-robots-tag"]).toContain("noindex");
    expect(response.headers()["content-security-policy"]).toMatch(
      /script-src 'nonce-/,
    );
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
    if (locale === "ar") {
      await selectTheme(page, "light");
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    }
    await page.getByRole("link", { name: copy.recovery, exact: true }).click();
    await expect(
      page.getByRole("heading", { name: copy.recovery, exact: true }),
    ).toBeVisible();
    const a11y = await new AxeBuilder({ page })
      .include("main")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(a11y.violations.map(({ id }) => id)).toEqual([]);
  }
  expect(violations).toEqual([]);
});

import { expect, test } from "@playwright/test";

test("admin aliases and direct private resources fail closed without a live owner", async ({
  request,
  page,
}) => {
  for (const [prefix, lang] of [
    ["/admin", "en"],
    ["/ar/admin/content", "ar"],
    ["/tr/owner/admin/seo", "tr"],
  ]) {
    const response = await page.goto(prefix);
    await expect(page).toHaveURL(new RegExp(`/${lang}/owner/sign-in$`));
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(response.headers()["content-security-policy"]).toContain(
      "frame-ancestors 'none'",
    );
    expect(response.headers()["x-robots-tag"]).toContain("noindex");
    await expect(page.locator(".admin-workspace")).toHaveCount(0);
  }
  const blocked = await request.get(
    "/api/owner/assets/00000000-0000-4000-8000-000000000001",
  );
  expect(blocked.status()).toBe(403);
  expect(blocked.headers()["cache-control"]).toContain("no-store");
  expect(await blocked.text()).toBe("");
});

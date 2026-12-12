import { expect, test } from "@playwright/test";

test("public search handles keyboard activation, exact locale and focus restoration", async ({
  page,
  request,
}) => {
  await page.goto("/ar");
  const trigger = page.getByRole("button", {
    name: "البحث في الموقع",
    exact: true,
  });
  await trigger.focus();
  await page.keyboard.press("Control+k");
  const field = page.getByRole("searchbox", { name: "البحث في الموقع" });
  await expect(field).toBeFocused();
  await field.fill("المشاريع");
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("link", { name: "المشاريع", exact: true }),
  ).toHaveAttribute("href", "/ar/projects");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  const denied = await request.get("/api/owner/search?locale=ar&q=مشروع");
  expect(denied.status()).toBe(403);
  expect(denied.headers()["cache-control"]).toMatch(/private.*no-store/);
});

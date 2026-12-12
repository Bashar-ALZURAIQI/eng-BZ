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
  await page.keyboard.press("Meta+k");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
  await expect(
    dialog.getByRole("link", { name: "المشاريع", exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await trigger.click();
  await field.fill("المشاريع");
  const link = dialog.getByRole("link", { name: "المشاريع", exact: true });
  await expect(link).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/ar\/projects$/);
  const denied = await request.get("/api/owner/search?locale=ar&q=مشروع");
  expect(denied.status()).toBe(403);
  expect(denied.headers()["cache-control"]).toMatch(/private.*no-store/);
  expect(
    (await request.get("/api/search?locale=ar&q=مشروع&offset=241")).status(),
  ).toBe(400);
});

test("mobile search debounces requests, paginates and announces empty and error states", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 820 });
  const queries = [];
  await page.route("**/api/search?*", (route) => {
    const params = new URL(route.request().url()).searchParams;
    queries.push(params.get("q"));
    if (params.get("q") === "problem") return route.fulfill({ status: 503 });
    const first = params.get("offset") === "0";
    return route.fulfill({
      json: {
        results: first
          ? [
              {
                href: "/en/projects",
                title: "Synthetic result",
                category: "Project",
                excerpt: null,
              },
            ]
          : [],
        more: first,
      },
    });
  });
  await page.goto("/en");
  await page.getByRole("button", { name: "Search site" }).click();
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("searchbox");
  await input.fill("sy");
  await input.fill("synthetic");
  await expect(dialog.getByRole("status")).toHaveText(
    "Results on this page: 1",
  );
  expect(queries).toEqual(["synthetic"]);
  await dialog.getByRole("button", { name: "Next" }).click();
  await expect(dialog.getByRole("status")).toHaveText("No matching results.");
  await input.fill("problem");
  await expect(dialog.getByRole("status")).toHaveText(
    "Search is temporarily unavailable.",
  );
});

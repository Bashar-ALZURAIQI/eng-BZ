import { expect, test } from "@playwright/test";

test("Vault routes fail closed without a live owner session", async ({
  page,
  request,
}) => {
  for (const [path, lang] of [
    ["/en/owner/admin/vault", "en"],
    ["/ar/admin/vault", "ar"],
    ["/tr/owner/admin/vault", "tr"],
  ]) {
    const response = await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/${lang}/owner/sign-in$`));
    expect(response?.headers()["cache-control"]).toContain("no-store");
    expect(response?.headers()["content-security-policy"]).toContain(
      "frame-ancestors 'none'",
    );
    expect(response?.headers()["x-robots-tag"]).toContain("noindex");
    await expect(page.locator(".admin-workspace")).toHaveCount(0);
    await expect(page.getByText("Private Vault")).toHaveCount(0);
  }

  const id = "00000000-0000-4000-8000-000000000001";
  for (const route of ["preview", "download"]) {
    const denied = await request.get(`/api/owner/vault/${id}/${route}`);
    expect(denied.status()).toBe(403);
    expect(denied.headers()["cache-control"]).toContain("no-store");
    expect(denied.headers()["x-robots-tag"]).toContain("noindex");
    expect(await denied.text()).toBe("");
  }

  const mutation = await request.post("/api/owner/vault", {
    multipart: {
      kind: "image",
      file: {
        name: "synthetic-denied.png",
        mimeType: "image/png",
        buffer: Buffer.from(
          "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5f0000000049454e44ae426082",
          "hex",
        ),
      },
    },
  });
  expect(mutation.status()).toBe(403);
  expect(mutation.headers()["cache-control"]).toContain("no-store");
  expect(await mutation.text()).toBe('{"state":"blocked"}');

  const notAllowed = await request.get("/api/owner/vault");
  expect(notAllowed.status()).toBe(405);
  expect(notAllowed.headers()["allow"]).toBe("POST");
});

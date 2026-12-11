import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { AxeBuilder } from "@axe-core/playwright";
import { expect } from "@playwright/test";
import sharp from "sharp";
import { themeStorageKey } from "../src/lib/theme.ts";

export async function exerciseVaultUpload({
  page,
  context,
  origin,
  ownerId,
  screenshot,
  service,
  sql,
}) {
  const id = randomUUID();
  const derivativeId = sql(`select app.vault_derivative_id('${id}')`);
  assert.match(derivativeId, /^[0-9a-f-]{36}$/);
  const bucket = "eng-bz-originals";
  const path = `${ownerId}/${id}.png`;
  const png = (background) =>
    sharp({ create: { width: 32, height: 32, channels: 4, background } })
      .png({ compressionLevel: 0 })
      .toBuffer();
  const original = await png("#33445588");
  const replacement = await png("#22334488");
  assert.equal(replacement.length, original.length);

  const post = (buffer) =>
    context.request.post(`${origin}/api/owner/vault`, {
      headers: {
        origin,
        "sec-fetch-site": "same-origin",
        "x-vault-upload-id": id,
      },
      multipart: {
        kind: "image",
        file: { name: "synthetic-vault.png", mimeType: "image/png", buffer },
      },
    });

  try {
    const corrupt = await post(original.subarray(0, 33));
    assert.equal(corrupt.status(), 415, "Reject the truncated PNG");

    const responses = await Promise.all([post(original), post(original)]);
    for (const response of responses) {
      assert.equal(
        response.status(),
        201,
        "Identical concurrent uploads succeed",
      );
      assert.deepEqual(await response.json(), { state: "uploaded", id });
    }
    assert.equal(
      (await post(replacement)).status(),
      409,
      "Reject different stored bytes",
    );
    assert.equal(
      (await post(original)).status(),
      201,
      "Retry the original after a conflict",
    );
    assert.equal(
      sql(`select checksum_sha256 from app.media_asset where id='${id}'`),
      createHash("sha256").update(original).digest("hex"),
    );

    const preview = await context.request.get(
      `${origin}/api/owner/vault/${id}/preview`,
    );
    assert.equal(preview.status(), 200);
    assert.equal(preview.headers()["content-type"], "image/webp");
    assert.match(preview.headers()["cache-control"], /private.*no-store/);
    const previewImage = await sharp(await preview.body()).metadata();
    assert.equal(previewImage.hasAlpha, true);

    const download = await context.request.get(
      `${origin}/api/owner/vault/${id}/download`,
    );
    assert.equal(download.status(), 200);
    assert.match(download.headers()["content-disposition"], /^attachment;/);
    assert.deepEqual(await download.body(), original);

    const locales = [
      {
        locale: "en",
        heading: "Private Vault",
        apply: "Apply",
        width: 1280,
        theme: "light",
      },
      {
        locale: "ar",
        heading: "الخزنة الخاصة",
        apply: "تطبيق",
        width: 390,
        theme: "dark",
      },
      {
        locale: "tr",
        heading: "Özel kasa",
        apply: "Uygula",
        width: 768,
        theme: "system",
      },
    ];
    for (const { locale, heading, apply, width, theme } of locales) {
      await page.setViewportSize({ width, height: 860 });
      await page.evaluate(
        ({ key, value }) => localStorage.setItem(key, value),
        { key: themeStorageKey, value: theme },
      );
      await page.goto(`${origin}/${locale}/owner/admin/vault`);
      await expect(
        page.getByRole("heading", { name: heading, exact: true }),
      ).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute(
        "dir",
        locale === "ar" ? "rtl" : "ltr",
      );
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.locator(".vault-usage")).toBeVisible();
      await page.locator('input[name="q"]').fill("synthetic-vault");
      await page.locator('select[name="kind"]').selectOption("image");
      await page.locator('select[name="sort"]').selectOption("name");
      await page.getByRole("button", { name: apply, exact: true }).click();
      await expect(page).toHaveURL(/q=synthetic-vault/);
      const file = page.getByRole("link", {
        name: "synthetic-vault.png",
        exact: true,
      });
      await expect(file).toBeVisible();
      assert.ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
        `Vault layout fits the viewport: ${locale}`,
      );
      const { violations } = await new AxeBuilder({ page })
        .include("main")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        violations.map(({ id }) => id),
        [],
        `Vault accessibility: ${locale}`,
      );
      await screenshot(page, `vault-${locale}-${theme}`);
      await file.click();
      await expect(
        page.getByRole("heading", { name: "synthetic-vault.png", exact: true }),
      ).toBeVisible();
      await expect
        .poll(() =>
          page
            .locator("img.vault-preview")
            .evaluate((image) => image.naturalWidth),
        )
        .toBe(32);
    }

    await page.goto(`${origin}/en/owner/admin/vault/${id}`);
    await page.getByLabel("Display file name").fill("synthetic-reviewed.png");
    await page.getByRole("button", { name: "Save name" }).click();
    await expect(
      page.getByRole("heading", { name: "synthetic-reviewed.png" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await page.getByRole("button", { name: "Confirm approval" }).click();
    await expect(
      page.getByRole("button", { name: "Approve", exact: true }),
    ).toBeDisabled();
    assert.equal(
      sql(
        `select status || ':' || visibility from app.media_asset where id='${id}'`,
      ),
      "approved:private",
    );
    await page.getByRole("button", { name: "Generate private WebP" }).click();
    await expect(
      page.getByRole("link", { name: "Download private derivative" }),
    ).toBeVisible();
    const rendition = await context.request.get(
      `${origin}/api/owner/vault/${derivativeId}/download`,
    );
    assert.equal(rendition.status(), 200);
    const derivativeBytes = await rendition.body();
    const derivativeInfo = await sharp(derivativeBytes).metadata();
    assert.equal(derivativeInfo.format, "webp");
    assert.equal(derivativeInfo.hasAlpha, true);
    assert.equal(derivativeInfo.exif, undefined);
    assert.equal(
      sql(
        `select checksum_sha256 from app.media_asset where id='${derivativeId}' and derivative_of='${id}' and status='draft' and visibility='private'`,
      ),
      createHash("sha256").update(derivativeBytes).digest("hex"),
    );
    assert.equal(
      (await fetch(`${origin}/api/media/${derivativeId}`)).status,
      404,
    );
    assert.deepEqual(
      await (
        await context.request.get(`${origin}/api/owner/vault/${id}/download`)
      ).body(),
      original,
    );
    await page.getByRole("link", { name: "Review private derivative" }).click();
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await page.getByRole("button", { name: "Confirm approval" }).click();
    await expect(
      page.getByRole("button", { name: "Approve", exact: true }),
    ).toBeDisabled();
    assert.equal(
      sql(
        `select status || ':' || visibility from app.media_asset where id='${derivativeId}'`,
      ),
      "approved:private",
    );
    assert.equal(
      (await fetch(`${origin}/api/media/${derivativeId}`)).status,
      404,
    );
    await page.goto(`${origin}/en/owner/admin/vault/${id}`);
    await page.getByRole("button", { name: "Reject", exact: true }).click();
    await page.getByRole("button", { name: "Confirm rejection" }).click();
    await expect(
      page.getByRole("button", { name: "Reject", exact: true }),
    ).toBeDisabled();
    assert.equal(
      sql(
        `select status || ':' || visibility from app.media_asset where id='${id}'`,
      ),
      "draft:private",
    );
  } finally {
    const renditionPath = `${ownerId}/${derivativeId}.webp`;
    const removedDerivative = await service.storage
      .from("eng-bz-public-media")
      .remove([renditionPath]);
    assert.ok(
      !removedDerivative.error,
      "Remove the synthetic derivative Storage object",
    );
    const removed = await service.storage.from(bucket).remove([path]);
    assert.ok(!removed.error, "Remove the synthetic Storage object");
    sql(
      `begin; delete from app.audit_event where entity_id in ('${id}','${derivativeId}'); delete from app.media_asset where id='${derivativeId}'; delete from app.media_asset where id='${id}'; commit;`,
    );
    assert.equal(
      sql(
        `select count(*) from storage.objects where bucket_id='eng-bz-public-media' and name='${renditionPath}'`,
      ),
      "0",
    );
    assert.equal(
      sql(
        `select count(*) from storage.objects where bucket_id='${bucket}' and name='${path}'`,
      ),
      "0",
    );
  }
  console.log(
    "Live AAL2 Vault upload, corrupt rejection, duplicate retries, byte integrity, private derivative generation, original download and cleanup passed.",
  );
}

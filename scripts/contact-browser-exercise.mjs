import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";

export async function exerciseContactBrowser({ page, browser, origin, sql }) {
  const visitor = await browser.newContext();
  const inquiry = await visitor.newPage();
  const subject = `Synthetic inquiry ${randomUUID()}`;
  const body = "استفسار اختباري <b>inert markup</b> Türkçe";
  const inbox = `${origin}/en/owner/admin/contact`;
  let inquiryId;
  try {
    await inquiry.goto(`${origin}/en/contact`);
    const form = inquiry.locator("form.contact-form");
    inquiryId = await form.locator('[name="requestId"]').inputValue();
    assert.match(inquiryId, /^[0-9a-f-]{36}$/);
    await form.getByLabel("Category").selectOption("research");
    await form.getByLabel("Name").fill("Synthetic visitor");
    await form.getByLabel("Email").fill("synthetic-visitor@example.invalid");
    await form.getByLabel("Subject").fill(subject);
    await form.getByLabel("Message").fill(body);
    await form.getByRole("button", { name: "Send inquiry" }).click();
    await expect(inquiry.getByText("Your inquiry was received.")).toBeVisible();
    assert.equal(
      sql(
        `select count(*) from app.contact_receipt where request_id='${inquiryId}' and notification_claimed_at is not null`,
      ),
      "1",
    );
    const publicSearch = await visitor.request.get(
      `${origin}/api/search?${new URLSearchParams({ locale: "en", q: subject })}`,
    );
    assert.equal(publicSearch.status(), 200);
    assert.doesNotMatch(await publicSearch.text(), /Synthetic inquiry/);
    const privateSearch = await visitor.request.get(
      `${origin}/api/owner/search?locale=en&q=inquiry`,
    );
    assert.equal(privateSearch.status(), 403);
    await page.goto(`${inbox}?id=${inquiryId}`);
    const record = page.locator("article").filter({ hasText: subject });
    await expect(record.getByText(body, { exact: true })).toBeVisible();
    await expect(record.locator("b")).toHaveCount(0);
    const reply = record
      .locator("form")
      .filter({ has: page.locator('[name="mode"][value="send"]') });
    for (const [replySubject, expected] of [
      ["Synthetic failure", /Synthetic failure.*Failed/],
      ["Synthetic success", /Synthetic success.*Delivered/],
    ]) {
      await reply.getByLabel("Subject").fill(replySubject);
      await reply.getByLabel("Message").fill("Controlled reply.");
      await reply.getByRole("button", { name: "Send reply" }).click();
      await expect(record.getByText(expected)).toBeVisible();
      if (replySubject === "Synthetic failure") {
        await record.getByRole("button", { name: "Retry reply" }).click();
        await expect
          .poll(() =>
            sql(
              `select attempts from app.contact_reply where message_id='${inquiryId}' and status='failed'`,
            ),
          )
          .toBe("2");
      }
    }
    await record.getByRole("button", { name: "Archive", exact: true }).click();
    const restore = record.getByRole("button", {
      name: "Restore",
      exact: true,
    });
    await expect(restore).toBeVisible();
    await restore.click();
    await expect(
      record.getByRole("button", { name: "Archive", exact: true }),
    ).toBeVisible();
    console.log(
      "Chromium verified signed inquiry, escaped content, private search boundary, controlled notice, reply, failed retry, archive and restore.",
    );
  } finally {
    await visitor.close();
    if (inquiryId && /^[0-9a-f-]{36}$/.test(inquiryId)) {
      sql(`begin;
        delete from app.audit_event where entity_id='${inquiryId}'
          or entity_id in (select id from app.contact_reply where message_id='${inquiryId}');
        delete from app.contact_reply where message_id='${inquiryId}';
        delete from app.contact_receipt where request_id='${inquiryId}';
        delete from app.contact_message where id='${inquiryId}';
        commit;`);
      assert.equal(
        sql(`select count(*) from app.contact_message where id='${inquiryId}'`),
        "0",
      );
    }
  }
}

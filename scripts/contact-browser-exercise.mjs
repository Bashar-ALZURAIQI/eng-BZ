import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

export async function exerciseContactBrowser({
  page,
  browser,
  origin,
  sql,
  screenshot,
}) {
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
    const hub = page.locator(".communication-hub");
    await expect(async () => {
      const inboxOnly = hub.getByRole("button", { name: "Inbox only" });
      await inboxOnly.click();
      await expect(inboxOnly).toHaveAttribute("aria-pressed", "true", {
        timeout: 500,
      });
    }).toPass({ timeout: 10000 });
    await expect(record).toBeHidden();
    await hub.getByRole("button", { name: "Reading mode" }).click();
    await expect(record).toBeVisible();
    await expect(
      hub.getByRole("region", { name: "Inquiry list" }),
    ).toBeHidden();
    await hub.getByRole("button", { name: "Split view" }).click();
    await screenshot?.(page, "b3-contact-split");
    sql(`insert into app.contact_message(category,name,email,subject,body,locale)
      select 'research','Synthetic pager','synthetic-pager@example.invalid','${subject} '||n,'Synthetic pagination','en'
      from generate_series(1,21) n`);
    await page.goto(
      `${inbox}?id=${inquiryId}&q=${encodeURIComponent(subject)}`,
    );
    await page
      .getByRole("searchbox", { name: "Search inquiries" })
      .fill(subject);
    await hub.locator('select[name="status"]').selectOption("new");
    await page
      .getByRole("region", { name: "Inquiry list" })
      .getByLabel("Category")
      .selectOption("research");
    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await expect(hub.locator(".admin-contact-threads li")).toHaveCount(20);
    await page.getByRole("link", { name: "Next", exact: true }).click();
    await expect(hub.locator(".admin-contact-threads li")).toHaveCount(2);
    await page.setViewportSize({ width: 1280, height: 620 });
    await page.goto(
      `${inbox}?id=${inquiryId}&q=${encodeURIComponent(subject)}`,
    );
    const panes = hub.locator(".communication-pane");
    await expect(hub.locator(".admin-contact-threads li")).toHaveCount(20);
    await expect(panes.first()).toBeVisible();
    await panes.first().evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    const scroll = await panes.first().evaluate((el) => ({
      top: el.scrollTop,
      height: el.clientHeight,
      total: el.scrollHeight,
      overflow: getComputedStyle(el).overflowY,
      rows: getComputedStyle(el.parentElement.parentElement).gridTemplateRows,
    }));
    assert.ok(scroll.top > 0, JSON.stringify(scroll));
    assert.equal(await panes.last().evaluate((el) => el.scrollTop), 0);
    await page.setViewportSize({ width: 1440, height: 900 });
    await record
      .getByRole("button", { name: "Follow-up", exact: true })
      .click();
    await record.getByLabel("Priority").selectOption("high");
    await record.getByLabel("Follow-up date").fill("2026-12-20");
    await record.getByLabel("Internal note").fill("Synthetic private note");
    await record
      .getByRole("button", { name: "Save follow-up and note" })
      .click();
    await expect
      .poll(() =>
        sql(
          `select priority||'/'||follow_up_on::text||'/'||internal_note from app.contact_message where id='${inquiryId}'`,
        ),
      )
      .toBe("high/2026-12-20/Synthetic private note");
    await screenshot?.(page, "b3-contact-follow-up");
    await record.getByRole("button", { name: "Reply", exact: true }).click();
    const reply = record
      .locator("form")
      .filter({ has: page.locator('[name="mode"][value="send"]') });
    await reply.getByLabel("Template language").selectOption("ar");
    await reply.getByLabel("Reply template").selectOption("acknowledgement");
    await reply.getByRole("button", { name: "Insert template" }).click();
    await expect(reply.getByLabel("Subject")).toHaveValue("شكرًا على استفسارك");
    assert.ok(
      await reply
        .getByRole("button", { name: "Preview reply" })
        .evaluate((button) => {
          const body = button.closest("form").querySelector("textarea");
          return (
            getComputedStyle(button).position === "static" &&
            body.getBoundingClientRect().bottom <=
              button.getBoundingClientRect().top
          );
        }),
    );
    await record.getByRole("button", { name: "Message", exact: true }).click();
    await record.getByRole("button", { name: "Reply", exact: true }).click();
    await expect(reply.getByLabel("Subject")).toHaveValue("شكرًا على استفسارك");
    for (const [replySubject, expected] of [
      ["Synthetic failure", /Synthetic failure.*Failed/],
      ["Synthetic success", /Synthetic success.*Delivered/],
    ]) {
      await reply.getByLabel("Subject").fill(replySubject);
      await reply.getByLabel("Message").fill("Controlled reply.");
      await reply.getByRole("button", { name: "Preview reply" }).click();
      const confirmation = record.getByRole("dialog", {
        name: "Confirm reply",
      });
      await expect(confirmation).toContainText(
        "synthetic-visitor@example.invalid",
      );
      assert.equal(
        sql(
          `select count(*) from app.contact_reply where message_id='${inquiryId}' and subject='${replySubject}'`,
        ),
        "0",
      );
      if (replySubject === "Synthetic success") {
        await expect(confirmation.getByRole("status")).toHaveCount(0);
        assert.ok(
          await confirmation.evaluate(
            (el) =>
              Math.abs(
                el.getBoundingClientRect().left +
                  el.clientWidth / 2 -
                  innerWidth / 2,
              ) < 4,
          ),
        );
        await screenshot?.(page, "b3-contact-confirmation");
      }
      await confirmation.getByRole("button", { name: "Send reply" }).click();
      if (replySubject === "Synthetic failure") {
        await expect(confirmation.getByRole("status")).toBeVisible();
        await confirmation
          .getByRole("button", { name: "Back to editing" })
          .click();
      } else {
        await expect(confirmation).toBeHidden();
      }
      await expect(record.getByText(expected)).toBeVisible();
      if (replySubject === "Synthetic failure") {
        await record.getByRole("button", { name: "Retry reply" }).click();
        const retry = record.getByRole("dialog", { name: "Retry reply" });
        await retry.getByRole("button", { name: "Retry reply" }).click();
        await expect
          .poll(() =>
            sql(
              `select attempts from app.contact_reply where message_id='${inquiryId}' and status='failed'`,
            ),
          )
          .toBe("2");
        await page.keyboard.press("Escape");
      }
    }
    await record.getByRole("button", { name: "Message", exact: true }).click();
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
    await record
      .getByRole("button", { name: "Mark as spam", exact: true })
      .click();
    await expect(
      record.getByRole("button", { name: "Restore", exact: true }),
    ).toBeVisible();
    await record.getByRole("button", { name: "Restore", exact: true }).click();
    await expect(
      record.getByRole("button", { name: "Archive", exact: true }),
    ).toBeVisible();
    const denied = await visitor.request.get(`${inbox}?id=${inquiryId}`, {
      maxRedirects: 0,
    });
    assert.ok([303, 307, 308].includes(denied.status()));
    assert.doesNotMatch(await denied.text(), /Synthetic private note/);
    for (const [locale, dir] of [
      ["en", "ltr"],
      ["ar", "rtl"],
      ["tr", "ltr"],
    ]) {
      await page.setViewportSize({ width: 1440, height: 900 });
      for (const theme of ["light", "dark", "system"]) {
        for (const sidebar of ["expanded", "collapsed", "hidden"]) {
          await page.evaluate(
            ({ theme, sidebar }) => {
              localStorage.setItem("eng-bz-theme", theme);
              localStorage.setItem("eng-bz-admin-sidebar", sidebar);
            },
            { theme, sidebar },
          );
          await page.goto(
            inbox.replace("/en/", "/" + locale + "/") + "?id=" + inquiryId,
          );
          await expect(page.locator("html")).toHaveAttribute("dir", dir);
          await expect(page.locator("html")).toHaveAttribute(
            "data-theme",
            theme,
          );
          await expect(page.locator(".admin-sidebar-toggle")).toHaveAttribute(
            "data-sidebar",
            sidebar,
          );
          assert.ok(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
        }
      }
      await page.setViewportSize({ width: 390, height: 840 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      const axe = await new AxeBuilder({ page })
        .include(".communication-hub")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        axe.violations.map(({ id, nodes }) => [
          id,
          nodes.map((node) => node.target),
        ]),
        [],
      );
      if (locale === "ar") await screenshot?.(page, "b3-contact-mobile");
    }
    console.log(
      "Chromium verified signed inquiry, escaped content, private search boundary, controlled notice, reply, failed retry, archive and restore.",
    );
  } finally {
    await visitor.close();
    sql(
      `delete from app.contact_message where subject like '${subject} %' and email='synthetic-pager@example.invalid'`,
    );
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

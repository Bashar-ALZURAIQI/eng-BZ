import assert from "node:assert/strict";
import { expect } from "@playwright/test";

export async function exerciseGitHubBrowser({
  page,
  origin,
  sql,
  schedulerToken,
}) {
  const repository = "synthetic-phase10";
  const projectSlug = "synthetic-phase10-linked-draft";
  const root = `${origin}/en/owner/admin/github`;
  const scheduler = `${origin}/api/integrations/github/sync`;
  assert.equal(
    sql(
      `select count(*) from app.github_repository where name='${repository}' or github_id=824634`,
    ),
    "0",
  );
  assert.equal(
    sql(
      `select count(*) from app.content_item where kind='project' and slug='${projectSlug}'`,
    ),
    "0",
  );
  let projectId;
  try {
    await page.goto(root);
    await page.getByLabel("Public repository name").fill("Synthetic-Phase10");
    await page.getByRole("button", { name: "Fetch for review" }).click();
    const card = page.locator("article").filter({
      has: page.getByRole("heading", { name: repository, exact: true }),
    });
    await expect(
      card.getByText("Controlled repository evidence"),
    ).toBeVisible();
    await expect(
      card.getByRole("link", { name: "Open on GitHub", exact: true }),
    ).toHaveAttribute(
      "href",
      `https://github.com/Bashar-ALZURAIQI/${repository}`,
    );
    await page
      .getByRole("searchbox", { name: "Find a repository" })
      .fill(repository);
    await page.getByLabel("Sort repositories").selectOption("name");
    await page.getByRole("button", { name: "Apply filters" }).click();
    const queueViews = page.getByRole("navigation", {
      name: "Review queue views",
    });
    await queueViews
      .getByRole("link", { name: "Fetch issues", exact: true })
      .click();
    await expect(card).toHaveCount(0);
    await queueViews
      .getByRole("link", { name: "Pending review", exact: true })
      .click();
    await expect(card).toBeVisible();
    await page.goto(root);
    await card.getByLabel("Decision").selectOption("approved");
    await card.getByRole("button", { name: "Save review decision" }).click();
    const create = card.getByRole("button", { name: "Create project draft" });
    await expect(create).toBeVisible();
    const draft = card.locator("form").filter({
      has: page.getByRole("button", { name: "Create project draft" }),
    });
    projectId = await draft.locator('[name="project"]').inputValue();
    assert.match(projectId, /^[a-f0-9-]{36}$/);
    await draft.getByLabel("URL identifier").fill(projectSlug);
    await create.click();
    await expect(page).toHaveURL(
      `${origin}/en/owner/admin/content/${projectId}`,
    );
    assert.equal(
      sql(`select status from app.content_item where id='${projectId}'`),
      "draft",
    );
    assert.equal(
      sql(
        `select count(*) from app.content_publication where content_item_id='${projectId}'`,
      ),
      "0",
    );
    await page.goto(root);
    await card.getByLabel(/Synchronize every/).fill("1");
    await card.getByLabel("Feature approved repository").check();
    await card
      .getByRole("button", { name: "Save synchronization settings" })
      .click();
    await expect
      .poll(() =>
        sql(
          `select sync_hours from app.github_repository where name='${repository}'`,
        ),
      )
      .toBe("1");
    assert.equal((await fetch(scheduler, { method: "POST" })).status, 403);
    const trigger = () =>
      fetch(scheduler, {
        method: "POST",
        headers: { Authorization: `Bearer ${schedulerToken}` },
      });
    const noDue = await trigger();
    assert.equal(noDue.status, 200);
    assert.deepEqual(await noDue.json(), { processed: 0 });
    sql(
      `update app.github_repository set last_attempt=now()-interval '2 hours' where name='${repository}'`,
    );
    const due = await trigger();
    assert.equal(due.status, 200);
    assert.deepEqual(await due.json(), { processed: 1 });
    assert.equal(
      sql(
        `select status from app.github_repository where name='${repository}'`,
      ),
      "ready",
    );
    assert.equal(
      sql(
        "select count(*) from app.import_staging_record where source_ref='github:824634'",
      ),
      "1",
    );
    assert.equal(
      sql(`select status from app.content_item where id='${projectId}'`),
      "draft",
    );
    console.log(
      "Chromium verified attested GitHub import, review, canonical draft and authenticated scheduled refresh of controlled upstream evidence.",
    );
  } finally {
    sql(`begin;
      delete from app.github_repository where name='${repository}';
      delete from app.audit_event where entity_id in (
        select id from app.import_staging_record where source_ref='github:824634'
      );
      delete from app.import_batch where source='github' and id in (
        select batch_id from app.import_staging_record where source_ref='github:824634'
      );
      commit;`);
    if (projectId && /^[a-f0-9-]{36}$/.test(projectId)) {
      sql(`begin;
        delete from app.audit_event where entity_id='${projectId}';
        delete from app.content_item where id='${projectId}' and slug='${projectSlug}' and status='draft';
        commit;`);
    }
  }
}

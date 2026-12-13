import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { AxeBuilder } from "@axe-core/playwright";
import { expect } from "@playwright/test";

export async function exerciseGitHubBrowser({
  page,
  origin,
  sql,
  schedulerToken,
  screenshot,
}) {
  const repository = "synthetic-b3-hub";
  const extra = ["synthetic-b3-hub-link", "synthetic-b3-hub-reject"];
  const names = [repository, ...extra]
    .map((name) => "'" + name + "'")
    .join(",");
  const sources = "'github:924634','github:924635','github:924636'";
  const projectSlug = "synthetic-b3-hub-linked-draft";
  const existingProject = randomUUID();
  const existingSlug = "synthetic-b3-existing-" + existingProject.slice(0, 8);
  const root = `${origin}/en/owner/admin/github`;
  const scheduler = `${origin}/api/integrations/github/sync`;
  assert.equal(
    sql(
      `select count(*) from app.github_repository where name in (${names}) or github_id in (924634,924635,924636)`,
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
    const openImport = () =>
      page.getByRole("button", { name: /Import repository/ });
    const importRepo = async (name) => {
      await page.goto(root);
      await openImport().click();
      const dialog = page.getByRole("dialog", { name: "Import repository" });
      await dialog.getByLabel("Public repository name").fill(name);
      await dialog.getByRole("button", { name: "Fetch for review" }).click();
      await expect(dialog.getByRole("status")).toHaveText("Changes saved.");
      await page.keyboard.press("Escape");
      await expect(openImport()).toBeFocused();
    };
    const workspace = (name, tab) =>
      root + "?" + new URLSearchParams({ repository: name, tab });
    await importRepo("Synthetic-B3-Hub");
    const card = page.locator(".hub-card").filter({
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
    await page.getByRole("link", { name: "Table", exact: true }).click();
    await expect(page.getByRole("table").getByRole("row").nth(1)).toContainText(
      repository,
    );
    await screenshot?.(page, "b3-github-table");
    await page.getByRole("link", { name: "Cards", exact: true }).click();
    await screenshot?.(page, "b3-github-cards");
    await card.getByRole("link", { name: repository, exact: true }).click();
    await page
      .getByRole("link", { name: "README & releases", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Synthetic README" }),
    ).toBeVisible();
    await expect(
      page.getByText("Synthetic release", { exact: true }),
    ).toBeVisible();
    await expect(page.locator(".hub-readme script")).toHaveCount(0);
    await expect(page.locator(".hub-readme")).toContainText("<script>");
    await screenshot?.(page, "b3-github-readme");
    await page
      .getByRole("link", { name: "Review & project linking", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Approve evidence", exact: true })
      .click();
    const confirm = page.getByRole("dialog", { name: "Approve evidence" });
    await expect(confirm).toBeVisible();
    await confirm
      .getByRole("button", { name: "Approve evidence", exact: true })
      .click();
    const create = page.getByRole("button", { name: "Create project draft" });
    await expect(create).toBeVisible();
    const draft = page.locator("form").filter({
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
    await page.goto(workspace(repository, "sync"));
    await page.getByLabel("Synchronization interval").selectOption("6");
    await page.getByLabel("Feature approved repository").check();
    const saveSync = page.getByRole("button", {
      name: "Save synchronization settings",
    });
    await saveSync.click();
    await expect
      .poll(() =>
        sql(
          `select sync_hours from app.github_repository where name='${repository}'`,
        ),
      )
      .toBe("6");
    await page.getByLabel("Synchronization interval").selectOption("custom");
    await page.getByLabel(/Hours/).fill("1");
    await saveSync.click();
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
    assert.equal(
      sql(`select count(*) from app.github_repository repo
        join app.owner_account owner on owner.id=repo.sync_owner and owner.is_active
        where repo.name not in (${names}) and repo.github_id is not null
          and repo.last_attempt <= now() - make_interval(hours=>repo.sync_hours)`),
      "0",
      "The scheduler exercise must leave preserved fixtures untouched",
    );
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
        "select count(*) from app.import_staging_record where source_ref='github:924634'",
      ),
      "1",
    );
    assert.equal(
      sql(`select status from app.content_item where id='${projectId}'`),
      "draft",
    );
    await page.getByLabel("Synchronization interval").selectOption("");
    await saveSync.click();
    await expect
      .poll(() =>
        sql(
          `select coalesce(sync_hours::text,'disabled') from app.github_repository where name='${repository}'`,
        ),
      )
      .toBe("disabled");
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 840 });
      assert.ok(
        await saveSync.evaluate((button) => {
          const form = button.closest("form");
          const area = button.getBoundingClientRect();
          return (
            !["sticky", "fixed", "absolute"].includes(
              getComputedStyle(button).position,
            ) &&
            Array.from(
              form.querySelectorAll("input:not([type=hidden]), select"),
            ).every((field) => field.getBoundingClientRect().bottom <= area.top)
          );
        }),
      );
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await screenshot?.(page, "b3-github-sync");
    sql(
      `insert into app.content_item(id,kind,slug) values ('${existingProject}','project','${existingSlug}')`,
    );
    await importRepo("https://github.com/Bashar-ALZURAIQI/" + extra[0]);
    await page.goto(workspace(extra[0], "review"));
    await page
      .getByRole("button", { name: "Approve evidence", exact: true })
      .click();
    const linkDialog = page.getByRole("dialog", { name: "Approve evidence" });
    await linkDialog.getByRole("searchbox").fill(existingSlug);
    await linkDialog
      .locator("select[name=project]")
      .selectOption(existingProject);
    await linkDialog
      .getByRole("button", { name: "Approve evidence", exact: true })
      .click();
    await expect(
      page.getByRole("link", { name: "Open linked project" }),
    ).toHaveAttribute("href", "/en/owner/admin/content/" + existingProject);
    await importRepo(extra[1]);
    await page.goto(workspace(extra[1], "review"));
    const reject = page.getByRole("button", {
      name: "Reject evidence",
      exact: true,
    });
    await reject.click();
    await page.keyboard.press("Escape");
    await expect(reject).toBeFocused();
    await reject.click();
    await page
      .getByRole("dialog", { name: "Reject evidence" })
      .getByRole("button", { name: "Reject evidence" })
      .click();
    await expect(page.locator(".hub-hero")).toContainText("Rejected");
    await page.goto(workspace(extra[1], "history"));
    await expect(page.locator(".hub-history")).toContainText("Rejected");
    assert.ok(
      [303, 307, 308].includes(
        (await fetch(workspace(repository, "readme"), { redirect: "manual" }))
          .status,
      ),
    );
    for (const [locale, dir] of [
      ["en", "ltr"],
      ["ar", "rtl"],
      ["tr", "ltr"],
    ]) {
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
            root.replace("/en/", "/" + locale + "/") + "?q=" + repository,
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
        .include(".github-hub")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        axe.violations.map(({ id, nodes }) => [
          id,
          nodes.map((node) => node.target),
        ]),
        [],
      );
      if (locale === "ar") await screenshot?.(page, "b3-github-mobile");
      await page.setViewportSize({ width: 1440, height: 1000 });
    }
    console.log(
      "Chromium verified attested GitHub import, review, canonical draft and authenticated scheduled refresh of controlled upstream evidence.",
    );
  } finally {
    sql(`begin;
      delete from app.github_repository where name in (${names});
      delete from app.audit_event where entity_id in (
        select id from app.import_staging_record where source_ref in (${sources})
      );
      delete from app.import_batch where source='github' and id in (
        select batch_id from app.import_staging_record where source_ref in (${sources})
      );
      commit;`);
    sql(
      `delete from app.content_item where id='${existingProject}' and slug='${existingSlug}' and status='draft'`,
    );
    if (projectId && /^[a-f0-9-]{36}$/.test(projectId)) {
      sql(`begin;
        delete from app.audit_event where entity_id='${projectId}';
        delete from app.content_item where id='${projectId}' and slug='${projectSlug}' and status='draft';
        commit;`);
    }
  }
}

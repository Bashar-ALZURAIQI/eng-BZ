import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const matrixPath = new URL("docs/REQUIREMENTS_TRACEABILITY.md", root);
const docsFolder = new URL("docs/", root);

test("governance links resolve inside the project", () => {
  const rootDocs = [
    "README.md",
    "AGENTS.md",
    "PROGRESS.md",
    "ROADMAP.md",
    "SECURITY.md",
  ];
  const docs = readdirSync(docsFolder).filter((file) => file.endsWith(".md"));
  for (const path of [...rootDocs, ...docs.map((file) => `docs/${file}`)]) {
    const url = new URL(path, root);
    const content = readFileSync(url, "utf8");
    for (const [, target] of content.matchAll(/\]\(([^\s)]+)\)/g)) {
      if (target.startsWith("#") || /^[a-z][a-z+.-]*:/i.test(target)) continue;
      const destination = new URL(target.split("#")[0], url);
      assert.ok(
        destination.href.startsWith(root.href) && existsSync(destination),
        `${path} -> ${target}`,
      );
    }
  }
});

test("traceability IDs are unique and every row has status, evidence and a prerequisite field", () => {
  const matrix = readFileSync(matrixPath, "utf8");
  const rows = matrix
    .split(/\r?\n/)
    .filter((line) => /^\| [A-Z]+-\d{2} /.test(line));
  assert.ok(rows.length >= 40);
  const ids = new Set();
  for (const row of rows) {
    const fields = row
      .split("|")
      .slice(1, -1)
      .map((field) => field.trim());
    assert.equal(fields.length, 7, row);
    assert.ok(fields.every(Boolean), row);
    assert.ok(!ids.has(fields[0]), fields[0]);
    ids.add(fields[0]);
  }
  const roadmap = readFileSync(new URL("ROADMAP.md", root), "utf8");
  assert.deepEqual(
    Array.from(roadmap.matchAll(/^\| (\d{2}) /gm), ([, phase]) =>
      Number(phase),
    ),
    Array.from({ length: 16 }, (_, phase) => phase),
  );
});

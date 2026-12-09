import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";
import { adminHref, modules, rowLabel } from "../src/lib/admin/labels.ts";
import {
  domainFields,
  editorialKinds,
  parseDomainFields,
  editDraft,
} from "../src/lib/admin/editorial.ts";
import { validateStudio } from "../src/lib/admin/studio.ts";
import { appearanceMotion } from "../src/lib/design/appearance-motion.ts";
import { appearanceCssVariables } from "../src/lib/design/appearance.ts";
import { defaultMotion } from "../src/lib/motion.ts";
import appearance from "../src/lib/design/default-appearance.json" with { type: "json" };
import seo from "../src/lib/seo/default-seo.json" with { type: "json" };

test("all canonical kinds have typed metadata fields and one localized manager", () => {
  assert.deepEqual(
    Object.keys(domainFields),
    editorialKinds.map(([key]) => key),
  );
  assert.equal(adminHref("ar", "content"), "/ar/owner/admin/content");
  for (const item of modules)
    for (const locale of ["en", "ar", "tr"]) assert.ok(rowLabel(locale, item));
});

test("editable domain fields reject embedded credentials, non-HTTPS sources and malformed dates", () => {
  const project = {
    category: "web_platform",
    maturity: "in_progress",
    repository_url: "https://example.invalid/repo",
    live_url: "",
    started_year: "2025",
    ended_year: "",
    verification: "unverified",
  };
  assert.equal(parseDomainFields("project", project).started_year, 2025);
  assert.equal(
    parseDomainFields("project", {
      ...project,
      repository_url: "https://sample@example.invalid/repo",
    }),
    null,
  );
  const credential = {
    category: "certification",
    issuer: "Fictional institute",
    issued_at: "2026-02-30",
    expires_at: "",
    credential_id: "",
    verification_url: "",
    verification: "unverified",
  };
  assert.equal(parseDomainFields("credential", credential), null);
});

test("structured drafts require explicit EN, AR and TR and refuse unsafe block links", () => {
  const blank = { title: "", summary: "", body: { blocks: [] } };
  const meta = { visibility: "private", featured: false, sort: 0, fields: {} };
  assert.equal(
    editDraft.safeParse({
      metadata: meta,
      translations: { en: blank, ar: blank, tr: blank },
    }).success,
    true,
  );
  assert.equal(
    editDraft.safeParse({
      metadata: meta,
      translations: { en: blank, ar: blank },
    }).success,
    false,
  );
  const unsafe = {
    ...blank,
    body: {
      blocks: [
        {
          type: "paragraph",
          content: [{ text: "test", href: "javascript:void(0)" }],
        },
      ],
    },
  };
  assert.equal(
    editDraft.safeParse({
      metadata: meta,
      translations: { en: unsafe, ar: blank, tr: blank },
    }).success,
    false,
  );
});

test("studio validation retains the approved presets and excludes protected destinations and images", () => {
  assert.equal(validateStudio("appearance", appearance).success, true);
  assert.equal(validateStudio("seo", seo).success, true);
  const wrong = structuredClone(seo);
  wrong.redirects = [
    {
      sourcePath: "/en/old",
      targetPath: "/en/owner/admin",
      statusCode: 301,
      active: true,
    },
  ];
  assert.equal(validateStudio("seo", wrong).success, false);
  const changed = structuredClone(appearance);
  changed.brand.favicon = "/ar/owner";
  assert.equal(validateStudio("appearance", changed).success, false);
});

test("studio field dictionaries label every configuration key in all three locales", async () => {
  const file = await readFile(
    new URL("../src/components/admin/studio-fields.tsx", import.meta.url),
    "utf8",
  );
  const source = ts.createSourceFile(
    "studio-fields.tsx",
    file,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let dictionary;
  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      node.name.getText(source) === "fieldLabels" &&
      node.initializer &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      dictionary = node.initializer;
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  assert.ok(dictionary, "studio field dictionary exists");

  const translations = new Map(
    dictionary.properties.map((entry) => {
      assert.ok(ts.isPropertyAssignment(entry));
      const key = entry.name.text;
      assert.ok(ts.isArrayLiteralExpression(entry.initializer));
      const values = entry.initializer.elements;
      assert.equal(values.length, 3, `${key} has EN/AR/TR labels`);
      for (const value of values) {
        assert.ok(ts.isStringLiteral(value) && value.text.trim());
      }
      return [key, values];
    }),
  );

  const keys = new Set();
  const collectKeys = (value) => {
    if (Array.isArray(value)) {
      for (const child of value) collectKeys(child);
    } else if (value && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) {
        keys.add(key);
        collectKeys(child);
      }
    }
  };
  collectKeys(appearance);
  collectKeys(seo);
  const missing = [...keys].filter((key) => !translations.has(key));
  assert.deepEqual(
    missing,
    [],
    "all configuration fields have localized labels",
  );
});

test("published page appearance applies only to its locale and theme and validates merged contrast", () => {
  const config = structuredClone(appearance);
  config.pageOverrides = [
    {
      page: "projects",
      locale: "ar",
      theme: "light",
      layout: { contentWidth: "68rem" },
    },
  ];
  assert.equal(validateStudio("appearance", config).success, true);
  const arabicProjects = { key: "projects", locale: "ar" };
  assert.equal(
    appearanceCssVariables(config, "light", arabicProjects)["--container-page"],
    "68rem",
  );
  assert.equal(
    appearanceCssVariables(config, "dark", arabicProjects)["--container-page"],
    "83rem",
  );
  config.pageOverrides[0].palette = { text: config.palettes.light.page };
  assert.equal(validateStudio("appearance", config).success, false);
});

test("restoring the approved appearance retains the original route motion presets", () => {
  assert.deepEqual(appearanceMotion(appearance), defaultMotion);
  const config = structuredClone(appearance);
  config.motion.animationDuration = 1.25;
  config.motion.particles.enabled = false;
  assert.equal(appearanceMotion(config).presets.home.speed, 0.8);
  assert.equal(appearanceMotion(config).presets.home.layers.particles, false);
  assert.equal(
    appearanceMotion(config).presets.research.layers.particles,
    false,
  );
});

test("motion effect overrides can force layers on or off without changing baseline", () => {
  const config = structuredClone(appearance);
  config.motion.effects.push("!circuits", "+code");
  assert.equal(appearanceMotion(config).presets.home.layers.circuits, false);
  assert.equal(appearanceMotion(config).presets.research.layers.code, true);
  assert.equal(validateStudio("appearance", config).success, true);

  config.motion.effects.push("+circuits");
  assert.equal(validateStudio("appearance", config).success, false);
});

import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import {
  sampleCredentials,
  sampleEducation,
  sampleExpertise,
  sampleJourney,
  sampleProjects,
  sampleResearch,
} from "../src/lib/design-review/data.ts";
import { reviewCopy } from "../src/lib/design-review/copy.ts";
import {
  resolveTypeface,
  typefaces,
  typefacesFor,
} from "../src/lib/design-review/typography.ts";
import { navigation, publicRoutes } from "../src/lib/site.ts";

const root = new URL("../", import.meta.url);
const locales = ["en", "ar", "tr"];

function keyShape(value) {
  if (Array.isArray(value)) return ["[]"];
  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .map((key) => [key, keyShape(value[key])]);
  }
  return typeof value;
}

function sourceFiles(folder) {
  return readdirSync(folder).flatMap((entry) => {
    const path = join(folder, entry);
    return statSync(path).isDirectory()
      ? sourceFiles(path)
      : path.endsWith(".ts") || path.endsWith(".tsx")
        ? [path]
        : [];
  });
}

test("review copy keeps the same complete shape in every locale", () => {
  const reference = keyShape(reviewCopy.en);
  for (const locale of locales) {
    assert.deepEqual(keyShape(reviewCopy[locale]), reference, locale);
  }
  for (const locale of locales) {
    assert.ok(reviewCopy[locale].notice.includes("."));
    assert.equal(Object.keys(reviewCopy[locale].concepts).length, 3);
    assert.equal(reviewCopy[locale].specimen.notes.length, 4);
  }
});

test("the review route is development-only, noindex and absent from navigation", () => {
  const page = readFileSync(
    new URL("src/app/[locale]/design-review/page.tsx", root),
    "utf8",
  );
  assert.match(page, /process\.env\.NODE_ENV !== "development"/);
  assert.match(page, /notFound\(\)/);
  assert.match(page, /robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
  assert.ok(!navigation.some(({ href }) => href.includes("design-review")));
  assert.ok(!publicRoutes.includes("/design-review"));
  for (const file of [
    "src/components/site-header.tsx",
    "src/components/site-footer.tsx",
  ]) {
    assert.doesNotMatch(
      readFileSync(new URL(file, root), "utf8"),
      /design-review/,
      file,
    );
  }
});

test("synthetic review records never reach a public module", () => {
  const consumers = sourceFiles(fileURLToPath(new URL("src", root)))
    .filter((file) => readFileSync(file, "utf8").includes("design-review/data"))
    .map((file) => file.replaceAll("\\", "/"));
  assert.ok(consumers.length >= 3);
  for (const file of consumers) {
    assert.match(
      file,
      /src\/(components\/design-review\/|app\/\[locale\]\/design-review\/)/,
      file,
    );
  }
});

test("every synthetic record is complete in English, Arabic and Turkish", () => {
  const records = [
    ...sampleProjects.flatMap((record) => [record.title, record.summary]),
    ...sampleExpertise.flatMap((record) => [record.title, record.description]),
    ...sampleResearch.flatMap((record) => [record.title, record.summary]),
    ...sampleJourney.flatMap((record) => [
      record.title,
      record.organization,
      record.summary,
    ]),
    ...sampleCredentials.flatMap((record) => [record.title, record.issuer]),
    sampleEducation.programme,
    sampleEducation.institution,
    sampleEducation.period,
  ];
  for (const record of records) {
    for (const locale of locales) {
      assert.ok(record[locale].trim(), `${locale} record`);
    }
  }
});

test("typeface candidates are localized and resolve only within their script", () => {
  for (const face of typefaces) {
    assert.ok(face.family.includes("sans-serif"));
    assert.ok(["variable", "static"].includes(face.weights));
    for (const locale of locales) {
      assert.ok(face.note[locale].trim(), `${face.id} ${locale}`);
    }
  }
  for (const locale of locales) {
    const available = typefacesFor(locale);
    assert.equal(available.filter(({ current }) => current).length, 1, locale);
  }
  assert.equal(resolveTypeface("ar", "cairo").id, "cairo");
  assert.equal(resolveTypeface("ar", "manrope").id, "ibm-plex");
  assert.equal(resolveTypeface("en", "cairo").id, "manrope");
  assert.equal(resolveTypeface("tr", "grotesk").id, "grotesk");
});

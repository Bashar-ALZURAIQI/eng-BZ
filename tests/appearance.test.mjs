import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appearanceCssVariables,
  appearanceSchemaVersion,
  assertAppearancePublishable,
  assertPortraitDerivativePublishable,
  contrastRatio,
  defaultAppearanceConfig,
  nextFactoryRevisionNumber,
  pageAppearance,
  validateAppearanceConfig,
} from "../src/lib/design/appearance.ts";
import { parsePublishedAppearance } from "../src/lib/design/repository.ts";

const cloneBaseline = () => structuredClone(defaultAppearanceConfig);

const revision = (overrides = {}) => ({
  id: "10000000-0000-4000-8000-000000000001",
  presetId: "20000000-0000-4000-8000-000000000001",
  revision: 1,
  status: "draft",
  schemaVersion: appearanceSchemaVersion,
  config: cloneBaseline(),
  basedOnRevisionId: null,
  createdBy: "30000000-0000-4000-8000-000000000001",
  createdAt: "2026-12-06T00:00:00.000Z",
  publishedAt: null,
  ...overrides,
});

test("the approved Phase 03.3 baseline is the valid default contract", () => {
  assert.equal(appearanceSchemaVersion, 1);
  assert.equal(defaultAppearanceConfig.baseline, "phase-03.3");
  assert.equal(defaultAppearanceConfig.schemaVersion, 1);
  assert.equal(defaultAppearanceConfig.palettes.light.page, "#f4f5ef");
  assert.equal(defaultAppearanceConfig.palettes.dark.page, "#080d18");
  assert.deepEqual(
    defaultAppearanceConfig.home.sections.map((section) => section.key),
    [
      "identity",
      "about",
      "education",
      "projects",
      "expertise",
      "research",
      "credentials",
      "journey",
      "contact",
    ],
  );
  assert.equal(validateAppearanceConfig(defaultAppearanceConfig).success, true);
});

test("semantic tokens reject arbitrary values that could inject CSS", () => {
  const injected = cloneBaseline();
  injected.layout.density = "compact; background: url(https://evil.example)";
  const density = validateAppearanceConfig(injected);
  assert.equal(density.success, false);

  const script = cloneBaseline();
  script.brand.wordmarkLight = "javascript:alert(1)";
  assert.equal(validateAppearanceConfig(script).success, false);

  const colour = cloneBaseline();
  colour.palettes.light.text = "red";
  assert.equal(validateAppearanceConfig(colour).success, false);

  const extraKey = cloneBaseline();
  extraKey.header.injected = "<script>alert(1)</script>";
  assert.equal(validateAppearanceConfig(extraKey).success, false);
});

test("contrast is enforced for text, links, focus and controls", () => {
  assert.ok(contrastRatio("#000000", "#ffffff") > 20);

  const lowContrast = cloneBaseline();
  lowContrast.palettes.light.text = "#f4f5ef";
  const result = validateAppearanceConfig(lowContrast);
  assert.equal(result.success, false);
  assert.ok(
    result.issues.some((issue) => issue.message.includes("Contrast")),
    "the validation reports the failing contrast pair",
  );

  const lowDarkBorder = cloneBaseline();
  lowDarkBorder.palettes.dark.border = "#0d1624";
  assert.equal(validateAppearanceConfig(lowDarkBorder).success, false);
});

test("structural uniqueness rules hold for sections, overrides and portraits", () => {
  const duplicateSection = cloneBaseline();
  duplicateSection.home.sections.push({ key: "identity", visible: false });
  assert.equal(validateAppearanceConfig(duplicateSection).success, false);

  const duplicateOverride = cloneBaseline();
  duplicateOverride.pageOverrides = [
    { page: "home", locale: "en", theme: "dark", visible: true },
    { page: "home", locale: "en", theme: "dark", visible: false },
  ];
  assert.equal(validateAppearanceConfig(duplicateOverride).success, false);

  const missingMedia = cloneBaseline();
  missingMedia.portrait = {
    ...missingMedia.portrait,
    placement: "hero",
    appearance: "derivative",
    mediaId: null,
  };
  const portrait = validateAppearanceConfig(missingMedia);
  assert.equal(portrait.success, false);
  assert.ok(
    portrait.issues.some((issue) => issue.path === "portrait.mediaId"),
    "a derivative cannot be configured without an approved asset",
  );

  const missingAlt = cloneBaseline();
  missingAlt.portrait = {
    ...missingAlt.portrait,
    appearance: "derivative",
    mediaId: "40000000-0000-4000-8000-000000000001",
    altText: null,
  };
  assert.equal(validateAppearanceConfig(missingAlt).success, false);

  const invalidCrop = cloneBaseline();
  invalidCrop.portrait.crop = { x: 60, y: 0, width: 50, height: 100 };
  assert.equal(validateAppearanceConfig(invalidCrop).success, false);

  const approvedDerivative = cloneBaseline();
  approvedDerivative.portrait = {
    ...approvedDerivative.portrait,
    placement: "hero",
    appearance: "derivative",
    mediaId: "40000000-0000-4000-8000-000000000001",
    altText: {
      en: "Portrait of Bashar Alzuraiqi",
      ar: "صورة بشار الزريقي",
      tr: "Bashar Alzuraiqi portresi",
    },
  };
  assert.equal(validateAppearanceConfig(approvedDerivative).success, true);
  assert.throws(
    () =>
      assertPortraitDerivativePublishable({
        id: "10000000-0000-4000-8000-000000000001",
        status: "draft",
        originalMediaAssetId: "40000000-0000-4000-8000-000000000001",
        derivativeMediaAssetId: "40000000-0000-4000-8000-000000000001",
        config: approvedDerivative.portrait,
        createdAt: "2026-12-06T00:00:00.000Z",
        publishedAt: null,
        withdrawnAt: null,
      }),
    /distinct from the private original/i,
  );
});

test("CSS custom properties are data-only and stay within the contract", () => {
  const variables = appearanceCssVariables(defaultAppearanceConfig);
  assert.ok(Object.isFrozen(variables));
  assert.equal(variables["--color-page"], "#f4f5ef");
  assert.equal(variables["--container-page"], "83rem");
  assert.equal(
    variables["--font-arabic-heading"],
    '"Cairo Variable", sans-serif',
  );
  for (const value of Object.values(variables)) {
    assert.ok(!value.includes(";"), "no declaration can be injected");
    assert.ok(!value.includes("{"), "no rule can be injected");
  }
});

test("per-page overrides resolve by page, locale and theme", () => {
  const config = cloneBaseline();
  config.pageOverrides = [
    {
      page: "projects",
      locale: "ar",
      theme: "dark",
      palette: { accent: "#f0d27a" },
      layout: { density: "compact" },
    },
  ];
  const applied = pageAppearance(config, "projects", "ar", "dark");
  assert.equal(applied.palette.accent, "#f0d27a");
  assert.equal(applied.layout.density, "compact");
  assert.equal(applied.layout.contentWidth, "83rem");

  const otherLocale = pageAppearance(config, "projects", "en", "dark");
  assert.equal(otherLocale.palette.accent, "#ecc86e");
  assert.equal(otherLocale.layout.density, "comfortable");
});

test("the publishing gate rejects non-drafts, live revisions and invalid data", () => {
  assert.doesNotThrow(() => assertAppearancePublishable(revision(), null));
  assert.throws(
    () => assertAppearancePublishable(revision({ status: "published" }), null),
    /draft/i,
  );
  assert.throws(
    () =>
      assertAppearancePublishable(
        revision({ id: "40000000-0000-4000-8000-000000000009" }),
        "40000000-0000-4000-8000-000000000009",
      ),
    /already live/i,
  );

  const invalid = revision();
  invalid.config.palettes.light.text = "#f4f5ef";
  assert.throws(() => assertAppearancePublishable(invalid, null), /invalid/i);

  assert.equal(nextFactoryRevisionNumber([]), 1);
  assert.equal(
    nextFactoryRevisionNumber([{ revision: 1 }, { revision: 4 }]),
    5,
  );
});

test("published remote rows are validated before rendering", () => {
  const published = parsePublishedAppearance({
    revision_id: "50000000-0000-4000-8000-000000000001",
    schema_version: 1,
    config: cloneBaseline(),
    published_at: "2026-12-06T00:00:00.000Z",
  });
  assert.equal(published.schemaVersion, 1);
  assert.equal(published.config.baseline, "phase-03.3");

  assert.throws(
    () =>
      parsePublishedAppearance({
        revision_id: "50000000-0000-4000-8000-000000000002",
        schema_version: 2,
        config: cloneBaseline(),
        published_at: "2026-12-06T00:00:00.000Z",
      }),
    /unsupported schema version/i,
  );

  const invalid = cloneBaseline();
  invalid.layout.gutter = "url(https://evil.example)";
  assert.throws(
    () =>
      parsePublishedAppearance({
        revision_id: "50000000-0000-4000-8000-000000000003",
        schema_version: 1,
        config: invalid,
        published_at: "2026-12-06T00:00:00.000Z",
      }),
    /invalid/i,
  );

  assert.throws(
    () =>
      parsePublishedAppearance({
        revision_id: null,
        schema_version: null,
        config: null,
        published_at: null,
      }),
    /missing its revision metadata/i,
  );
});

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appearanceCssVariables,
  appearancePortraitVisible,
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

  const privateRoute = cloneBaseline();
  privateRoute.brand.wordmarkDark = "/api/owner/assets/private";
  assert.equal(validateAppearanceConfig(privateRoute).success, false);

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

  const hiddenIdentity = cloneBaseline();
  hiddenIdentity.home.sections.find(({ key }) => key === "identity").visible =
    false;
  assert.equal(validateAppearanceConfig(hiddenIdentity).success, false);

  const hiddenRoute = cloneBaseline();
  hiddenRoute.pageOverrides = [
    { page: "projects", locale: "all", theme: "all", visible: false },
  ];
  assert.equal(validateAppearanceConfig(hiddenRoute).success, false);

  const duplicateFeaturedRecord = cloneBaseline();
  duplicateFeaturedRecord.featured.projects = [
    "40000000-0000-4000-8000-000000000001",
    "40000000-0000-4000-8000-000000000001",
  ];
  assert.equal(
    validateAppearanceConfig(duplicateFeaturedRecord).success,
    false,
  );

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

  const missingBackgroundRemoval = cloneBaseline();
  missingBackgroundRemoval.portrait.backgroundTreatment = "removed-bg-blend";
  assert.equal(
    validateAppearanceConfig(missingBackgroundRemoval).success,
    false,
  );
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
  assert.equal(variables["--type-scale-factor"], "1");
  assert.equal(variables["--layout-section-padding"], "0rem");
  for (const value of Object.values(variables)) {
    assert.ok(!value.includes(";"), "no declaration can be injected");
    assert.ok(!value.includes("{"), "no rule can be injected");
  }
});

test("appearance settings produce operational layout, color and type tokens", () => {
  const config = cloneBaseline();
  config.palettes.light.primary = "#005779";
  config.palettes.light.heading = "#102a44";
  config.typography.scale.ratio = 1.32;
  config.layout.contentWidth = "90rem";
  config.layout.density = "compact";
  config.layout.gridVariant = "compact";
  config.layout.cardVariant = "technical";
  config.layout.sectionPadding = "1.25rem";
  config.shape.borderWidth = "2px";
  config.shape.shadow = "glow";

  const variables = appearanceCssVariables(config, "light");
  assert.equal(variables["--color-primary"], "#005779");
  assert.equal(variables["--color-heading"], "#102a44");
  assert.equal(variables["--container-page-content"], "90rem");
  assert.equal(variables["--layout-content-gap"], "1rem");
  assert.match(variables["--layout-grid-template"], /14rem/);
  assert.equal(variables["--layout-card-padding"], "var(--space-3)");
  assert.equal(variables["--layout-card-radius"], "0.2rem");
  assert.equal(variables["--layout-section-padding"], "1.25rem");
  assert.equal(variables["--border-width"], "2px");
  assert.match(variables["--shadow-panel"], /0 0 2\.75rem/);
  assert.ok(Number(variables["--type-scale-factor"]) > 1);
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

test("overlapping page overrides resolve deterministically by specificity", () => {
  const config = cloneBaseline();
  config.pageOverrides = [
    {
      page: "projects",
      locale: "all",
      theme: "dark",
      palette: { accent: "#9b6b00" },
    },
    {
      page: "projects",
      locale: "ar",
      theme: "all",
      palette: { accent: "#7a5600" },
    },
    {
      page: "projects",
      locale: "ar",
      theme: "dark",
      palette: { accent: "#815900" },
    },
  ];

  assert.equal(
    pageAppearance(config, "projects", "ar", "dark").palette.accent,
    "#815900",
  );
  assert.equal(
    pageAppearance(config, "projects", "tr", "dark").palette.accent,
    "#9b6b00",
  );
  assert.equal(
    pageAppearance(config, "projects", "en", "dark").palette.accent,
    "#9b6b00",
  );
});

test("portrait placement selects only its supported public page consumers", () => {
  const portrait = cloneBaseline().portrait;
  assert.equal(appearancePortraitVisible(portrait, "home"), true);
  assert.equal(appearancePortraitVisible(portrait, "about"), false);

  portrait.placement = "about";
  portrait.pages.about = true;
  assert.equal(appearancePortraitVisible(portrait, "home"), false);
  assert.equal(appearancePortraitVisible(portrait, "about"), true);

  portrait.placement = "hidden";
  assert.equal(appearancePortraitVisible(portrait, "about"), false);

  portrait.placement = "hero";
  portrait.pages.professional = true;
  assert.equal(appearancePortraitVisible(portrait, "professional"), true);
  assert.equal(appearancePortraitVisible(portrait, "academic"), false);
  assert.equal(
    validateAppearanceConfig({ ...cloneBaseline(), portrait }).success,
    true,
  );
  portrait.pages.card = true;
  assert.equal(appearancePortraitVisible(portrait, "card"), true);
  assert.equal(
    validateAppearanceConfig({ ...cloneBaseline(), portrait }).success,
    true,
  );
  portrait.pages.cv = true;
  assert.equal(
    validateAppearanceConfig({ ...cloneBaseline(), portrait }).success,
    false,
  );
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

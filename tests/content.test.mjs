import assert from "node:assert/strict";
import { test } from "node:test";
import { copy } from "../src/lib/content/copy.ts";
import { previewProjects, syntheticProject } from "../src/lib/content/demo.ts";
import {
  formatEvidenceDate,
  formatYearRange,
  localize,
} from "../src/lib/content/localize.ts";
import { projectView } from "../src/lib/content/projection.ts";
import { contentRepository } from "../src/lib/content/repository.ts";
import { locales } from "../src/lib/locales.ts";
import { messages } from "../src/lib/messages.ts";
import { navigation, publicRoutes, switchLocaleHref } from "../src/lib/site.ts";

const localeKeys = Object.keys(locales);

test("the public adapter preserves approved identity and keeps unreviewed content out", () => {
  const profile = contentRepository.getProfile();
  for (const locale of localeKeys) {
    assert.equal(localize(profile.name, locale), messages[locale].name);
    assert.equal(
      localize(profile.biography, locale),
      messages[locale].aboutText,
    );
    assert.ok(copy[locale].projects.emptyTitle.trim());
  }
  assert.equal(contentRepository.listProjects().length, 0);
  assert.equal(contentRepository.getProject("example-case-study"), undefined);
  assert.equal(contentRepository.listCredentials().length, 0);
  assert.equal(contentRepository.listLanguages().length, 0);
  assert.equal(previewProjects().length, 0);
});

test("synthetic case study geometry and metadata are shared, with exact localized views", () => {
  const record = syntheticProject();
  const view = projectView(record);
  assert.equal(view.slug, record.shared.slug);
  assert.deepEqual(view.technologies, record.shared.technologies);
  assert.equal("translations" in view, false);
  assert.equal("status" in view, false);
  assert.equal("visibility" in view, false);
  assert.notEqual(view.caseStudy.en[0].text, view.caseStudy.ar[0].text);
  assert.notEqual(view.summary.en, view.summary.tr);
  assert.equal(
    view.caseStudy.ar.some(({ type }) => type === "table"),
    true,
  );
  assert.equal(
    projectView({
      ...record,
      translations: { ...record.translations, tr: undefined },
    }),
    undefined,
  );
  assert.equal(
    projectView({
      ...record,
      translations: {
        ...record.translations,
        ar: {
          ...record.translations.ar,
          fields: { ...record.translations.ar.fields, caseStudy: [] },
        },
      },
    }),
    undefined,
  );
});

test("contact uses the approved professional address", () => {
  assert.deepEqual(
    contentRepository.listContactChannels().map(({ href }) => href),
    ["mailto:eng.bashar.alzuraiqi@gmail.com"],
  );
});

test("locale switching preserves valid nested routes and the navigation groups", () => {
  assert.equal(switchLocaleHref("/en", "ar"), "/ar");
  assert.equal(
    switchLocaleHref("/en/projects/example-case-study", "tr"),
    "/tr/projects/example-case-study",
  );
  assert.equal(switchLocaleHref("/ar/journey", "en"), "/en/journey");
  assert.equal(switchLocaleHref("/en/design", "ar"), "/ar");
  assert.deepEqual(
    navigation.map(({ href }) => href),
    publicRoutes,
  );
  assert.deepEqual(localeKeys, ["en", "ar", "tr"]);
  assert.equal(publicRoutes.length, 7);
});

test("shared years and evidence dates are formatted without translated replacements", () => {
  assert.equal(formatYearRange("en", { startYear: 2024 }, "Present"), "2024");
  assert.match(
    formatYearRange("ar", { startYear: 2024, ongoing: true }, "حتى الآن"),
    /حتى الآن$/,
  );
  assert.equal(formatYearRange("tr", { endYear: 2025 }, "Günümüz"), "2025");
  assert.equal(formatYearRange("en", {}, "Present"), undefined);
  assert.equal(formatEvidenceDate("tr", "2026-02-30"), undefined);
  assert.notEqual(
    formatEvidenceDate("en", "2026-12-04"),
    formatEvidenceDate("tr", "2026-12-04"),
  );
});

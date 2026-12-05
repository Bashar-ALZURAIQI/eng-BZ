import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { copy } from "../src/lib/content/copy.ts";
import { locales } from "../src/lib/locales.ts";

const read = (path) =>
  readFileSync(new URL(`../src/app/${path}`, import.meta.url), "utf8");

const tokens = read("tokens.css");
const globals = read("globals.css");
const publicFonts = read("public-fonts.css");
const ui = read("ui.css");
const home = read("home.css");

function declarations(source, block) {
  const start = source.indexOf(block);
  assert.notEqual(start, -1, `Missing block: ${block}`);
  const open = source.indexOf("{", start);
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, index);
    }
  }
  throw new Error(`Unclosed block: ${block}`);
}

function value(source, name) {
  const match = source.match(new RegExp(`--${name}:\\s*([^;]+);`));
  assert.ok(match, `Missing token --${name}`);
  return match[1].replace(/\s+/g, " ").trim();
}

test("public routes load only the four approved font families", () => {
  assert.match(globals, /@import "\.\/public-fonts\.css"/);
  assert.match(publicFonts, /cairo-arabic-wght-normal\.woff2/);
  assert.match(publicFonts, /tajawal-arabic-400-normal\.woff2/);
  for (const latin of ["space-grotesk", "plus-jakarta-sans"]) {
    assert.ok(publicFonts.includes(`${latin}-latin-wght-normal.woff2`));
    assert.ok(publicFonts.includes(`${latin}-latin-ext-wght-normal.woff2`));
  }
  assert.doesNotMatch(
    globals + publicFonts,
    /manrope|ibm-plex|alexandria|\.woff\b/i,
  );
});

test("semantic typography roles resolve through locale-aware families", () => {
  assert.match(value(tokens, "font-latin-heading"), /Space Grotesk Variable/);
  assert.match(value(tokens, "font-latin-body"), /Plus Jakarta Sans Variable/);
  assert.match(value(tokens, "font-arabic-heading"), /Cairo Variable/);
  assert.match(value(tokens, "font-arabic-body"), /Tajawal/);

  for (const role of [
    "heading",
    "body",
    "display",
    "page-heading",
    "section-heading",
    "card-heading",
    "support",
    "nav",
    "button",
    "caption",
    "metadata",
    "rich",
  ]) {
    assert.match(value(tokens, `font-${role}`), /var\(--font-/);
  }
  assert.equal(value(tokens, "font-heading"), "var(--font-latin-heading)");
  assert.equal(value(tokens, "font-body"), "var(--font-latin-body)");
});

test("Arabic switches family, line height and tracking without Latin transforms", () => {
  const arabic = declarations(tokens, '[lang="ar"]');
  assert.equal(value(arabic, "font-heading"), "var(--font-arabic-heading)");
  assert.equal(value(arabic, "font-body"), "var(--font-arabic-body)");
  assert.equal(value(arabic, "tracking-display"), "0");
  assert.equal(value(arabic, "tracking-heading"), "0");
  assert.equal(value(arabic, "tracking-label"), "normal");
  assert.equal(value(arabic, "transform-label"), "none");
  const lineHeight = Number.parseFloat(value(arabic, "leading-display"));
  assert.ok(
    lineHeight >= 1.2,
    `Arabic display line height too tight: ${lineHeight}`,
  );
});

test("display typography stays within a readable desktop range", () => {
  const display = value(tokens, "type-display");
  const maximum = Number.parseFloat(display.match(/([\d.]+)rem\)/)?.[1] ?? "0");
  assert.ok(
    maximum >= 4 && maximum <= 5,
    `Unexpected display maximum: ${maximum}rem`,
  );
  const tracking = Number.parseFloat(value(tokens, "tracking-display"));
  assert.ok(
    tracking >= -0.05 && tracking <= -0.03,
    `Unexpected tracking: ${tracking}em`,
  );
  assert.match(ui, /\.ui-heading[\s\S]*font-family: var\(--font-heading\)/);
  assert.match(home, /\.hero-title[\s\S]*font-family: var\(--font-heading\)/);
});

test("every locale provides the signature stage and exact interface copy", () => {
  for (const [code] of Object.entries(locales)) {
    const locale = copy[code];
    assert.ok(locale, `Missing copy for ${code}`);
    assert.ok(locale.hero.stage.trim(), `Missing stage label for ${code}`);
    assert.ok(locale.explore.lead.trim(), `Missing explore lead for ${code}`);
    assert.ok(
      locale.sections.explore.trim(),
      `Missing explore heading for ${code}`,
    );
  }
  assert.equal(copy.en.hero.stage, "Signature stage");
  assert.equal(copy.ar.hero.stage, "المنصة المميزة");
  assert.equal(copy.tr.hero.stage, "İmza sahnesi");
});

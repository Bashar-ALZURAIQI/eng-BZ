import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { messages } from "../src/lib/messages.ts";
import {
  defaultPortraitPresentation,
  isPortraitVisible,
} from "../src/lib/portrait.ts";

const tokens = readFileSync(
  new URL("../src/app/tokens.css", import.meta.url),
  "utf8",
);

function lightDark(name) {
  const line = tokens
    .split(/\r?\n/)
    .find((entry) => entry.trimStart().startsWith(`${name}:`));
  const match = line?.match(/light-dark\(#([0-9a-f]{6}),\s*#([0-9a-f]{6})\)/i);
  assert.ok(match, `Expected a light-dark pair for ${name}`);
  return { light: `#${match[1]}`, dark: `#${match[2]}` };
}

function channel(value) {
  const normalized = value / 255;
  return normalized <= 0.04045
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const digits = hex.slice(1);
  const [red, green, blue] = [0, 2, 4].map((offset) =>
    parseInt(digits.slice(offset, offset + 2), 16),
  );
  return (
    0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue)
  );
}

function contrast(foreground, background) {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort(
    (left, right) => right - left,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

function scopedTokens(scope) {
  const marker = `[data-demo-theme="${scope}"] {`;
  const start = tokens.lastIndexOf(marker);
  assert.ok(start >= 0, `Missing ${marker}`);
  const block = tokens.slice(start, tokens.indexOf("}", start));
  return new Map(
    Array.from(block.matchAll(/--([\w-]+):\s*([^;]+);/g), ([, name, value]) => [
      `--${name}`,
      value.trim(),
    ]),
  );
}

test("theme showcase panels mirror the semantic light and dark pairs", () => {
  const dark = scopedTokens("dark");
  const light = scopedTokens("light");
  const names = [
    "--color-page",
    "--color-surface",
    "--color-surface-alt",
    "--color-text",
    "--color-muted",
    "--color-border",
    "--color-divider",
    "--color-link",
    "--color-gold-text",
    "--color-focus",
    "--color-action",
    "--color-action-ink",
    "--color-action-hover",
    "--color-secondary-action",
    "--color-success",
    "--color-warning",
    "--color-error",
    "--color-info",
    "--color-disabled",
    "--color-disabled-surface",
    "--color-blueprint-line",
    "--color-blueprint-highlight",
  ];
  assert.deepEqual([...light.keys()].sort(), [...dark.keys()].sort());
  for (const name of names) {
    const pair = lightDark(name);
    assert.equal(light.get(name), pair.light, `${name} light panel`);
    assert.equal(dark.get(name), pair.dark, `${name} dark panel`);
  }
});

test("brand palette keeps the approved eng.BZ values", () => {
  for (const [token, value] of [
    ["--color-eng-ink", "#080d18"],
    ["--color-eng-navy", "#14243d"],
    ["--color-eng-cyan", "#00d9ff"],
    ["--color-eng-gold", "#d4af37"],
    ["--color-eng-paper", "#f5f7fa"],
  ]) {
    assert.match(tokens, new RegExp(`${token}:\\s*${value};`, "i"));
  }
});

test("semantic token pairs meet WCAG 2.2 AA contrast in both themes", () => {
  const page = lightDark("--color-page");
  const action = lightDark("--color-action");
  const pairs = [
    ["--color-text", page, 4.5],
    ["--color-muted", page, 4.5],
    ["--color-link", page, 4.5],
    ["--color-gold-text", page, 4.5],
    ["--color-error", page, 4.5],
    ["--color-success", page, 4.5],
    ["--color-warning", page, 4.5],
    ["--color-info", page, 4.5],
    ["--color-border", page, 3],
    ["--color-focus", page, 3],
    ["--color-action-ink", action, 4.5],
  ];
  for (const [name, background, minimum] of pairs) {
    const foreground = lightDark(name);
    for (const theme of ["light", "dark"]) {
      const ratio = contrast(foreground[theme], background[theme]);
      assert.ok(
        ratio >= minimum,
        `${name} in ${theme} theme is ${ratio.toFixed(2)}:1`,
      );
    }
  }
});

test("portrait presentation hides pages unless explicitly enabled", () => {
  assert.equal(isPortraitVisible(defaultPortraitPresentation, "home"), true);
  for (const page of ["about", "professional", "academic", "card", "cv"]) {
    assert.equal(isPortraitVisible(defaultPortraitPresentation, page), false);
  }
  assert.notDeepEqual(
    defaultPortraitPresentation.desktop.focalPoint,
    defaultPortraitPresentation.mobile.focalPoint,
  );
  assert.equal(defaultPortraitPresentation.effects.particles, false);
  assert.equal(defaultPortraitPresentation.effects.parallax, false);
});

test("every locale provides the same complete interface messages", () => {
  const reference = Object.keys(messages.en).sort();
  for (const locale of ["en", "ar", "tr"]) {
    assert.deepEqual(Object.keys(messages[locale]).sort(), reference);
    for (const value of Object.values(messages[locale])) {
      if (typeof value === "string") assert.ok(value.trim(), `${locale} copy`);
    }
    assert.equal(Object.keys(messages[locale].groups).length, 7);
    assert.ok(messages[locale].positioning.includes("·"));
  }
});

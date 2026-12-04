import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import {
  defaultTheme,
  themeBootstrap,
  themeStorageKey,
  themes,
} from "../src/lib/theme.ts";

test("first-paint bootstrap applies each valid preference and handles denied storage", () => {
  for (const value of [
    ...themes,
    null,
    "invalid",
    new Error("storage disabled"),
  ]) {
    const dataset = { theme: defaultTheme };
    runInNewContext(themeBootstrap, {
      document: { documentElement: { dataset } },
      localStorage: {
        getItem(key) {
          assert.equal(key, themeStorageKey);
          if (value instanceof Error) throw value;
          return value;
        },
      },
    });
    assert.equal(dataset.theme, themes.includes(value) ? value : defaultTheme);
  }
});

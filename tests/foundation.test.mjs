import assert from "node:assert/strict";
import { test } from "node:test";
import { isLocale, locales } from "../src/lib/locales.ts";
import { navigation, site } from "../src/lib/site.ts";

test("retains the approved locale set and recognizes only own keys", () => {
  assert.deepEqual(Object.keys(locales), ["en", "ar", "tr"]);
  assert.equal(locales.ar.direction, "rtl");
  assert.equal(isLocale("tr"), true);
  assert.equal(isLocale("constructor"), false);
  assert.equal(isLocale("fr"), false);
});

test("reserves all seven groups and exposes implemented public routes", () => {
  assert.deepEqual(
    navigation.map(({ key }) => key),
    [
      "home",
      "about",
      "projects",
      "research",
      "credentials",
      "journey",
      "contact",
    ],
  );
  assert.deepEqual(
    navigation.map(({ href }) => href),
    [
      "",
      "/about",
      "/projects",
      "/research",
      "/credentials",
      "/journey",
      "/contact",
    ],
  );
  assert.equal(new URL(site.github).hostname, "github.com");
  assert.equal(new URL(site.linkedin).hostname, "www.linkedin.com");
  assert.equal(site.brand, "eng.BZ");
});

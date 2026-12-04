import assert from "node:assert/strict";
import { test } from "node:test";
import { approvedTranslations, hasText } from "../src/lib/content/manual.ts";
import {
  isLocalPath,
  isRichContent,
  isSafeRichLink,
} from "../src/lib/content/rich.ts";

const ready = (title) => ({
  origin: "owner-manual",
  revision: 1,
  fields: { title },
  review: { decision: "approved", revision: 1 },
});
const approved = {
  id: "sample",
  status: "published",
  visibility: "public-view-only",
  shared: { year: 2024 },
  translations: { en: ready("Sample"), ar: ready("عينة"), tr: ready("Örnek") },
};
const complete = (fields) => hasText(fields.title);

test("publication requires all three manually entered versions with current owner review", () => {
  assert.equal(approvedTranslations(approved, complete)?.ar.title, "عينة");
  for (const ar of [
    undefined,
    { ...ready("عينة"), review: undefined },
    { ...ready("عينة"), revision: 2 },
    { ...ready("عينة"), origin: "import" },
    ready("  "),
  ]) {
    assert.equal(
      approvedTranslations(
        { ...approved, translations: { ...approved.translations, ar } },
        complete,
      ),
      undefined,
    );
  }
  for (const visibility of ["private", "restricted"]) {
    assert.equal(
      approvedTranslations({ ...approved, visibility }, complete),
      undefined,
    );
  }
  assert.equal(
    approvedTranslations({ ...approved, status: "draft" }, complete),
    undefined,
  );
});

test("rich content allows structured text and approved asset references only", () => {
  assert.equal(
    isRichContent([
      { type: "heading", level: 3, text: "Sample" },
      {
        type: "paragraph",
        content: ["Example ", { text: "link", href: "/en" }],
      },
      { type: "list", ordered: true, items: [["One"]] },
      { type: "image", assetId: "example-image", alt: "Example symbol" },
      {
        type: "table",
        caption: "Measurements",
        headers: ["Unit"],
        rows: [["cm"]],
      },
      { type: "quote", content: ["Illustrative quotation"] },
      { type: "code", language: "text", code: "<example>" },
    ]),
    true,
  );
  for (const href of [
    "//example.invalid",
    "/\\example.invalid",
    "javascript:alert(1)",
    "data:text/html,example",
    "http://example.invalid",
  ]) {
    assert.equal(isSafeRichLink(href), false);
  }
  assert.equal(isSafeRichLink("https://example.invalid"), true);
  assert.equal(isLocalPath("https://example.invalid"), false);
  assert.equal(
    isRichContent([{ type: "html", html: "<p>Example</p>" }]),
    false,
  );
  assert.equal(
    isRichContent([{ type: "heading", level: 1, text: "Example" }]),
    false,
  );
  assert.equal(
    isRichContent([{ type: "image", assetId: "/external", alt: "" }]),
    false,
  );
  assert.equal(
    isRichContent([
      { type: "table", caption: "Example", headers: ["A"], rows: [["a", "b"]] },
    ]),
    false,
  );
});

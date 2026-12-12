import assert from "node:assert/strict";
import test from "node:test";
import { vCard } from "../src/lib/content/business-card.ts";

test("vCard folds Unicode by bytes and escapes injected text properties", () => {
  const name = "عائشة, Çağrı";
  const notes = "العربية Türkçe ".repeat(12).trim();
  const exported = vCard(
    {
      name,
      fields: { title: "Engineer; Lead\r\nTEL:injected", bio: notes },
      email: null,
      phone: null,
      portfolio: false,
      links: [
        { label: "Approved", url: "https://example.invalid/?a=x,y;z" },
        { label: "Invalid", url: "https://example.invalid/\nTEL:injected" },
      ],
    },
    "https://example.invalid/tr",
  );
  const lines = exported.split("\r\n");
  assert.ok(lines.every((line) => Buffer.byteLength(line) <= 75));
  assert.ok(lines.some((line) => line.startsWith(" ")));
  assert.equal(
    lines.some((line) => /^(EMAIL|TEL):/.test(line)),
    false,
  );
  assert.equal(
    exported.replaceAll("\r\n ", ""),
    [
      "BEGIN:VCARD",
      "VERSION:4.0",
      "FN:عائشة\\, Çağrı",
      "TITLE:Engineer\\; Lead\\nTEL:injected",
      `NOTE:${notes}`,
      "URL:https://example.invalid/?a=x,y;z",
      "END:VCARD",
      "",
    ].join("\r\n"),
  );
});

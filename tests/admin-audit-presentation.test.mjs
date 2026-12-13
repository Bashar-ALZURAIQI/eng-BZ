import assert from "node:assert/strict";
import test from "node:test";
import { auditCsv } from "../src/lib/admin/audit-csv.ts";
import { auditEntityLabel } from "../src/lib/admin/audit-labels.ts";

test("record types are localized with literal fallback for unknown codes", () => {
  assert.equal(auditEntityLabel("ar", "media_asset"), "ملف في الخزنة");
  assert.equal(auditEntityLabel("tr", "content_item"), "İçerik kaydı");
  assert.equal(auditEntityLabel("en", "constructor"), "constructor");
});

test("CSV exports the explicit audit projection with quoted, formula-safe text", () => {
  const row = {
    id: "id",
    action: "  ＝example",
    entity_type: 'record,"other"',
    entity_id: null,
    actor: "\tArabic\nالعربية",
    created_at: "2026-12-13T00:00:00Z",
    secret: "omitted",
  };
  assert.equal(
    auditCsv([row]),
    "\uFEFFid,action,entity_type,entity_id,actor,created_at\r\n" +
      '"id","Text:   ＝example","record,""other""","","Text: \tArabic\nالعربية","2026-12-13T00:00:00Z"\r\n',
  );
});

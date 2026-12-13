import assert from "node:assert/strict";
import test from "node:test";
import { unzipSync, strFromU8 } from "fflate";
import { cvDocument, cvTemplates } from "../src/lib/cv/document.ts";
import { renderCvDocx } from "../src/lib/cv/docx.ts";

test("Word exports are editable multilingual Office packages and honor approved section visibility", async () => {
  const examples = {
    en: "Example engineering record",
    ar: "سجل هندسي تجريبي",
    tr: "Örnek mühendislik kaydı",
  };
  for (const [locale, name] of Object.entries(examples)) {
    for (const template of cvTemplates) {
      const data = cvDocument.parse({
        locale,
        template,
        name,
        target: "Review & engineering",
        config: { summary: "First line\nSecond line" },
        sections: [
          { key: "education", visible: true },
          { key: "project", visible: false },
        ],
        records: [
          { kind: "education", title: name, summary: "Approved text" },
          {
            kind: "project",
            title: "Hidden project marker",
            summary: "Hidden text",
          },
        ],
      });
      const bytes = await renderCvDocx(data);
      assert.equal(bytes.subarray(0, 4).toString("hex"), "504b0304");
      const files = unzipSync(bytes);
      assert.ok(files["[Content_Types].xml"]);
      const body = strFromU8(files["word/document.xml"]);
      assert.ok(body.includes(name));
      assert.match(body, /Review &amp; engineering/);
      assert.match(body, /Approved text/);
      assert.match(body, /<w:br\/>/);
      assert.doesNotMatch(body, /Hidden project marker|<html/);
      if (locale === "ar") {
        assert.match(body, /<w:bidi\/?/);
        assert.match(body, /<w:rtl\/?/);
      }
    }
  }
});

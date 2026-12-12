import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { cvDocument, cvTemplates } from "../src/lib/cv/document.ts";
import { chromiumCvRenderer } from "../src/lib/cv/pdf.ts";

const directory = process.argv[2];
assert(directory, "Provide an output directory for synthetic PDFs");
await mkdir(directory, { recursive: true });

const examples = {
  en: [
    "Alex Example",
    "Technical fellowship",
    "Structural design and review",
    "Reviewed drawings and documented design assumptions.",
  ],
  ar: [
    "آية مثال",
    "زمالة هندسية",
    "التصميم الإنشائي والمراجعة",
    "راجعت المخططات ووثقت افتراضات التصميم.",
  ],
  tr: [
    "Deniz Örnek",
    "Mühendislik bursu",
    "Yapısal tasarım ve inceleme",
    "Çizimleri inceledi ve tasarım varsayımlarını belgeledi.",
  ],
};
const kinds = [
  "experience",
  "education",
  "project",
  "skill",
  "publication",
  "research",
  "achievement",
  "credential",
  "volunteering",
  "language",
];

for (const [locale, [name, target, title, summary]] of Object.entries(
  examples,
)) {
  for (const template of cvTemplates) {
    const base = {
      locale,
      template,
      name,
      target,
      config: {
        summary,
        links: [{ label: "Portfolio", url: "https://example.com/portfolio" }],
      },
      records: kinds.map((kind) => ({ kind, title, summary })),
    };
    const bytes = await chromiumCvRenderer.render(cvDocument.parse(base));
    assert.equal(Buffer.from(bytes.subarray(0, 5)).toString(), "%PDF-");
    await writeFile(join(directory, `${template}-${locale}.pdf`), bytes);
    if (template === "ats") {
      const overflow = await chromiumCvRenderer.render(
        cvDocument.parse({
          ...base,
          records: Array.from({ length: 60 }, (_, index) => ({
            kind: "experience",
            title: `${title} ${index + 1}`,
            summary,
          })),
        }),
      );
      await writeFile(join(directory, `overflow-${locale}.pdf`), overflow);
    }
  }
}
const mixed = await chromiumCvRenderer.render(
  cvDocument.parse({
    locale: "ar",
    template: "ats",
    name: "آية مثال",
    target: "AISC 360 — هندسة إنشائية",
    config: {
      summary: "راجعت مشروع Bridge-01 بتاريخ 2024-05-17، والحمل 12.5 kN.",
    },
    records: [],
  }),
);
await writeFile(join(directory, "mixed-ar.pdf"), mixed);
console.log(
  "Rendered 18 template PDFs, 3 overflow PDFs and 1 mixed Arabic PDF.",
);

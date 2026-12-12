import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { z } from "zod";

export const cvTemplates = [
  "technical",
  "ats",
  "academic",
  "signature",
  "editorial",
  "compact",
] as const;
const record = z.object({
  kind: z.string(),
  title: z.string(),
  summary: z.string(),
  fields: z.record(z.string(), z.unknown()).nullable().optional(),
});
export const cvDocument = z.object({
  locale: z.enum(["en", "ar", "tr"]),
  template: z.enum(cvTemplates),
  name: z.string(),
  target: z.string(),
  config: z.object({
    summary: z.string().optional(),
    position: z.string().optional(),
    links: z.array(z.object({ label: z.string(), url: z.url() })).optional(),
  }),
  records: z.array(record),
  sections: z
    .array(z.object({ key: z.string(), visible: z.boolean() }))
    .optional(),
});
export type CvDocument = z.infer<typeof cvDocument>;

const sectionNames: Record<string, [string, string, string]> = {
  education: ["Education", "التعليم", "Eğitim"],
  experience: ["Experience", "الخبرة", "Deneyim"],
  project: ["Projects", "المشاريع", "Projeler"],
  credential: [
    "Certifications and Training",
    "الشهادات والتدريب",
    "Sertifikalar ve Eğitimler",
  ],
  achievement: [
    "Achievements and Awards",
    "الإنجازات والجوائز",
    "Başarılar ve Ödüller",
  ],
  research: ["Research", "البحث العلمي", "Araştırma"],
  publication: ["Publications", "المنشورات", "Yayınlar"],
  skill: ["Skills", "المهارات", "Beceriler"],
  volunteering: ["Volunteering", "التطوع", "Gönüllülük"],
  language: ["Languages", "اللغات", "Diller"],
};
const orders: Record<CvDocument["template"], string[]> = {
  technical: ["project", "skill", "experience", "education"],
  ats: ["experience", "education", "skill", "credential"],
  academic: ["education", "research", "publication", "credential"],
  signature: ["experience", "achievement", "project", "education"],
  editorial: ["experience", "education", "project", "skill"],
  compact: ["education", "achievement", "research", "volunteering"],
};
const styleByTemplate: Record<CvDocument["template"], string> = {
  technical:
    "header{border-block-start:6pt solid #075985;padding-top:12pt} article{border-inline-start:2pt solid #d0e3ed;padding-inline-start:8pt}",
  ats: "header{border-bottom:1pt solid #222} h2{font-size:12pt} body{color:#111}",
  academic:
    "header{text-align:center;border-bottom:1pt solid #424242} .publication article{padding-inline-start:14pt;text-indent:-14pt} h2{border-bottom:.5pt solid #aaa}",
  signature:
    "header{background:#122739;color:white;padding:16pt} section h2{font-size:15pt} .achievement{border-block:1pt solid #6b7e8b;padding-block:5pt}",
  editorial:
    "header{border-inline-start:9pt solid #24605a;padding-inline-start:14pt} section h2{color:#24605a} .skill article,.language article{display:inline-block;margin-inline-end:10pt}",
  compact:
    "header{border-block:2pt solid #68521e;padding-block:10pt} h2{background:#f3eedc;padding:3pt 6pt} section{margin-block:13pt}",
};

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character,
  );
const req = createRequire(import.meta.url);
const fontFiles = [
  [
    "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
    "U+0000-00FF,U+2000-206F",
  ],
  [
    "@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2",
    "U+0100-024F,U+1E00-1EFF",
  ],
  [
    "@fontsource-variable/cairo/files/cairo-arabic-wght-normal.woff2",
    "U+0600-06FF,U+0750-077F,U+0870-089F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF",
  ],
] as const;
let fontCss: Promise<string> | undefined;
function embeddedFonts() {
  fontCss ??= Promise.all(
    fontFiles.map(async ([file, range]) => {
      const bytes = await readFile(req.resolve(file));
      return `@font-face{font-family:CV;src:url(data:font/woff2;base64,${bytes.toString("base64")}) format("woff2");font-weight:100 900;unicode-range:${range}}`;
    }),
  ).then((rules) => rules.join("\n"));
  return fontCss;
}

export async function renderCvHtml(data: CvDocument) {
  const language = ["en", "ar", "tr"].indexOf(data.locale);
  const priority = data.sections?.length
    ? data.sections.filter(({ visible }) => visible).map(({ key }) => key)
    : [
        ...new Set([
          ...orders[data.template],
          ...data.records.map(({ kind }) => kind),
        ]),
      ];
  const group = priority
    .flatMap((kind) => {
      const rows = data.records.filter((item) => item.kind === kind);
      const label = sectionNames[kind]?.[language];
      if (!label || !rows.length) return [];
      return [
        `<section class="${escape(kind)}"><h2>${escape(label)}</h2>${rows
          .map(
            (item) =>
              `<article><h3>${escape(item.title)}</h3><p>${escape(item.summary)}</p></article>`,
          )
          .join("")}</section>`,
      ];
    })
    .join("");
  const links = (data.config.links ?? []).filter(({ url }) =>
    ["https:", "mailto:"].includes(new URL(url).protocol),
  );
  const summary = ["Professional Summary", "الملخص المهني", "Mesleki Özet"][
    language
  ];
  return `<!doctype html><html lang="${data.locale}" dir="${data.locale === "ar" ? "rtl" : "ltr"}"><head>
<meta charset="utf-8"><title>${escape(data.name)}</title><style>
${await embeddedFonts()}
@page{size:A4;margin:16mm}
*{box-sizing:border-box}body{font:10.5pt/1.45 CV,sans-serif;color:#18232a;margin:0;overflow-wrap:anywhere}
h1,h2,h3,p{margin:0} h1{font-size:25pt;line-height:1.2}h2{font-size:13pt;margin-block:10pt 4pt;break-after:avoid}
h3{font-size:10.5pt;break-after:avoid}p{white-space:pre-wrap;orphans:3;widows:3}
header{padding-bottom:8pt;break-inside:avoid}article{margin-block:0 6pt;break-inside:avoid}a{color:inherit;text-decoration:underline}
@media screen{body{max-width:210mm;padding:16mm;margin:auto}}
${styleByTemplate[data.template]}</style></head><body>
<header><h1>${escape(data.name)}</h1><p>${escape(data.target)}</p>
${data.config.position ? `<p>${escape(data.config.position)}</p>` : ""}
${links.map(({ url, label }) => `<a href="${escape(url)}">${escape(label)}</a>`).join(" · ")}</header>
${data.config.summary ? `<section><h2>${summary}</h2><p>${escape(data.config.summary)}</p></section>` : ""}
${group}</body></html>`;
}

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { cvDraftOptions } from "./options.ts";

export const cvTemplates = [
  "technical",
  "ats",
  "academic",
  "signature",
  "editorial",
  "compact",
] as const;
const record = z.object({
  id: z.uuid().optional(),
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
  config: cvDraftOptions.extend({
    summary: z.string().optional(),
  }),
  photo: z
    .string()
    .regex(/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/)
    .optional(),
  records: z.array(record),
  sections: z
    .array(z.object({ key: z.string(), visible: z.boolean() }))
    .optional(),
});
export type CvDocument = z.infer<typeof cvDocument>;

export const sectionNames: Record<string, [string, string, string]> = {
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
export const orders: Record<CvDocument["template"], string[]> = {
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
const fontFiles = [
  [
    "@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2",
    "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
    "100 900",
    "CV Inter",
  ],
  [
    "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
    "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
    "100 900",
    "CV Inter",
  ],
  [
    "@fontsource-variable/cairo/files/cairo-arabic-wght-normal.woff2",
    "U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC",
    "200 1000",
    "CV Cairo",
  ],
] as const;
let fontCss: Promise<string> | undefined;
function embeddedFonts() {
  fontCss ??= Promise.all(
    fontFiles.map(async ([file, range, weights, family]) => {
      const bytes = await readFile(
        resolve(process.cwd(), "node_modules", file),
      );
      return `@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${bytes.toString("base64")}) format("woff2");font-weight:${weights};unicode-range:${range}}`;
    }),
  ).then((rules) => rules.join("\n"));
  return fontCss;
}

export function cvContentSections(data: CvDocument) {
  const language = ["en", "ar", "tr"].indexOf(data.locale);
  const priority = data.sections?.length
    ? data.sections.filter(({ visible }) => visible).map(({ key }) => key)
    : [
        ...new Set([
          ...orders[data.template],
          ...data.records.map(({ kind }) => kind),
        ]),
      ];
  return priority.flatMap((kind) => {
    const rows = data.records.filter((item) => item.kind === kind);
    const label = sectionNames[kind]?.[language];
    return label && rows.length
      ? [
          {
            kind,
            label,
            rows: rows.map((item) => ({
              title: item.title,
              description:
                (item.id && data.config.descriptions?.[item.id]) ||
                item.summary,
            })),
          },
        ]
      : [];
  });
}

export async function renderCvHtml(data: CvDocument) {
  const text = (value: string) => {
    if (data.locale !== "ar") return escape(value);
    // Keep ISO dates and Latin technical quantities together inside RTL text.
    return escape(value).replace(
      /\b(?:\d{4}-\d{2}-\d{2}|\d+(?:\.\d+)?[ \u00a0]+[A-Za-z]{1,8})\b/g,
      (token) => `<bdi dir="ltr">${token}</bdi>`,
    );
  };
  const language = ["en", "ar", "tr"].indexOf(data.locale);
  const group = cvContentSections(data)
    .map(
      ({ kind, label, rows }) =>
        `<section class="${escape(kind)}"><h2>${escape(label)}</h2>${rows
          .map(
            (item) =>
              `<article><h3>${text(item.title)}</h3><p>${text(item.description)}</p></article>`,
          )
          .join("")}</section>`,
    )
    .join("");
  const links = [
    ...(data.config.links ?? []),
    ...(data.config.resolvedLinks ?? []),
  ];
  const summary = ["Professional Summary", "الملخص المهني", "Mesleki Özet"][
    language
  ];
  return `<!doctype html><html lang="${data.locale}" dir="${data.locale === "ar" ? "rtl" : "ltr"}"><head>
<meta charset="utf-8"><title>${escape(data.name)}</title><style>
${await embeddedFonts()}
@page{size:A4;margin:16mm}
*{box-sizing:border-box}body{font:10.5pt/1.45 "CV Inter","CV Cairo",sans-serif;color:#18232a;margin:0;overflow-wrap:anywhere}
h1,h2,h3,p{margin:0} h1{font-size:25pt;line-height:1.2}h2{font-size:13pt;margin-block:10pt 4pt;break-after:avoid}
h3{font-size:10.5pt;break-after:avoid}p{white-space:pre-wrap;orphans:3;widows:3}
header{padding-bottom:8pt;break-inside:avoid}article{margin-block:0 6pt;break-inside:avoid}a{color:inherit;text-decoration:underline}
.cv-photo{float:inline-end;width:24mm;height:29mm;object-fit:cover;margin-inline-start:8pt;border-radius:3pt}header::after{content:"";display:block;clear:both}
@media screen{body{max-width:210mm;padding:16mm;margin:auto}}
${styleByTemplate[data.template]}</style></head><body>
<header>${data.photo ? `<img class="cv-photo" src="${data.photo}" alt="">` : ""}<h1>${text(data.name)}</h1><p>${text(data.target)}</p>
${data.config.position ? `<p>${text(data.config.position)}</p>` : ""}
${data.config.location ? `<p>${text(data.config.location)}</p>` : ""}
${links.map(({ url, label }) => `<a href="${escape(url)}">${escape(label)}</a>`).join(" · ")}</header>
${data.config.summary ? `<section><h2>${summary}</h2><p>${text(data.config.summary)}</p></section>` : ""}
${group}</body></html>`;
}

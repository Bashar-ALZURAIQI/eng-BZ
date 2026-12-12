import { z } from "zod";
import {
  isRichContent,
  isSafeRichLink,
  type RichBlock,
} from "../content/rich.ts";

export const editorialKinds = [
  [
    "profile",
    "Identity and biography",
    "الهوية والسيرة",
    "Kimlik ve biyografi",
  ],
  ["education", "Education", "التعليم", "Eğitim"],
  ["experience", "Work experience", "الخبرة العملية", "İş deneyimi"],
  ["leadership", "Leadership", "القيادة", "Liderlik"],
  ["volunteering", "Volunteering", "التطوع", "Gönüllülük"],
  ["project", "Projects", "المشاريع", "Projeler"],
  ["skill", "Skills", "المهارات", "Beceriler"],
  ["language", "Languages", "اللغات", "Diller"],
  ["research", "Research", "الأبحاث", "Araştırma"],
  ["publication", "Publications", "المنشورات", "Yayınlar"],
  ["article", "Articles", "المقالات", "Makaleler"],
  [
    "credential",
    "Credentials and training",
    "الشهادات والتدريب",
    "Belgeler ve eğitimler",
  ],
  [
    "achievement",
    "Awards and achievements",
    "الجوائز والإنجازات",
    "Ödüller ve başarılar",
  ],
  [
    "conference",
    "Conferences and seminars",
    "المؤتمرات والندوات",
    "Konferans ve seminerler",
  ],
  ["journey", "Timeline", "المسيرة", "Zaman çizelgesi"],
  ["gallery", "Gallery", "المعرض", "Galeri"],
] as const;

export const editorLocales = ["en", "ar", "tr"] as const;
export const visibilities = [
  "private",
  "restricted",
  "public_view_only",
  "public_download",
] as const;
export const visibilityLabels = [
  ["private", "Private", "خاص", "Özel"],
  ["restricted", "Restricted", "مقيّد", "Kısıtlı"],
  ["public_view_only", "Public view", "عرض عام", "Herkese açık görüntüleme"],
  ["public_download", "Public download", "تنزيل عام", "Herkese açık indirme"],
] as const;

export type EditorialKind = (typeof editorialKinds)[number][0];
export const editorialKindSchema = z.enum(
  editorialKinds.map(([value]) => value),
);
export const slugSchema = z
  .string()
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const visibility = z.enum(visibilities);
const storedEditorBlocks = z.custom<RichBlock[]>(
  (value) =>
    Array.isArray(value) &&
    (value.length === 0 || isRichContent(value)) &&
    value.length <= 100,
);

export const localeDraft = z.object({
  title: z.string().max(300),
  summary: z.string().max(4000),
  body: z.object({ blocks: storedEditorBlocks }),
});
const savedTranslation = localeDraft.extend({
  complete: z.boolean(),
  review: z.enum(["approved", "rejected"]).nullable(),
});
const fields = z.record(
  z.string(),
  z.union([z.string(), z.boolean(), z.number(), z.null()]),
);
export const attachmentList = z
  .array(
    z.object({
      id: z.uuid(),
      access: z.enum(["private", "public_view_only", "public_download"]),
    }),
  )
  .max(30);
export const attachmentReferencesSchema = z.array(
  z.object({
    id: z.uuid(),
    kind: z.string(),
    mime_type: z.string(),
    original_filename: z.string().nullable(),
    public_view: z.boolean(),
    public_download: z.boolean(),
  }),
);
export type AttachmentReferences = z.infer<typeof attachmentReferencesSchema>;
const meta = z.object({
  visibility,
  sort: z.number().int().min(-100000).max(100000),
  featured: z.boolean(),
  fields,
  attachments: attachmentList.optional(),
});
export const editDraft = z.object({
  metadata: meta,
  translations: z.object({ en: localeDraft, ar: localeDraft, tr: localeDraft }),
});
export const emptyTranslation = {
  title: "",
  summary: "",
  body: { blocks: [] as RichBlock[] },
  complete: false,
  review: null,
};

const itemSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  kind: editorialKindSchema,
  status: z.enum(["draft", "published", "archived"]),
  visibility,
  featured: z.boolean(),
  sort_order: z.number().int(),
  updated_at: z.iso.datetime({ offset: true }),
});
export const adminRecordSchema = z.object({
  item: itemSchema,
  metadata: meta,
  translations: z.partialRecord(z.enum(editorLocales), savedTranslation),
  revision: z.number().int().nonnegative(),
  live: z.number().int().positive().nullable(),
  history: z.array(
    z.object({
      revision: z.number().int(),
      created_at: z.iso.datetime({ offset: true }),
      snapshot: z.json(),
    }),
  ),
});
export type AdminRecord = z.infer<typeof adminRecordSchema>;
export const adminRecordList = z.object({
  total: z.number().int().nonnegative(),
  records: z.array(itemSchema.extend({ title: z.string().nullable() })),
});
export const referencesSchema = z.object({
  organizations: z.array(z.object({ id: z.uuid(), name: z.string() })),
  media: z.array(
    z.object({
      id: z.uuid(),
      kind: z.enum(["image", "portrait", "brand", "social"]),
      width: z.number().nullable(),
      height: z.number().nullable(),
      created_at: z.string(),
      derivative: z.boolean(),
    }),
  ),
});
export type AdminReferences = z.infer<typeof referencesSchema>;

type Field = {
  name: string;
  labels: [string, string, string];
  type?:
    "date" | "number" | "url" | "email" | "flag" | "organization" | "related";
  options?: readonly string[];
  defaultValue?: string;
};
const field = (
  name: string,
  en: string,
  ar: string,
  tr: string,
  other: Omit<Field, "name" | "labels"> = {},
): Field => ({ name, labels: [en, ar, tr], ...other });
const org = field(
  "organization_id",
  "Linked organization",
  "الجهة المرتبطة",
  "Bağlı kuruluş",
  { type: "organization" },
);
const orgText = field(
  "organization",
  "Organization name",
  "اسم الجهة",
  "Kuruluş adı",
);
const location = field("location", "Location", "الموقع", "Konum");
const privateLocation = field(
  "location",
  "Private location",
  "الموقع الخاص",
  "Özel konum",
);
export const relatedSourceKinds = [
  "skill",
  "journey",
  "gallery",
  "project",
  "credential",
  "achievement",
  "research",
  "publication",
  "article",
  "conference",
] as const;
export const relatedTargetKinds = [
  "skill",
  "journey",
  "gallery",
  "project",
  "credential",
  "experience",
  "research",
  "publication",
  "achievement",
  "conference",
] as const;
const relatedRecords = field(
  "related_records",
  "Related published records",
  "السجلات المنشورة ذات الصلة",
  "İlgili yayımlanmış kayıtlar",
  { type: "related" },
);
const verification = field(
  "verification",
  "Verification",
  "التحقق",
  "Doğrulama",
  {
    options: ["unverified", "source_derived", "verified"],
    defaultValue: "unverified",
  },
);
const start = field(
  "start_date",
  "Start date",
  "تاريخ البدء",
  "Başlangıç tarihi",
  { type: "date" },
);
const end = field("end_date", "End date", "تاريخ الانتهاء", "Bitiş tarihi", {
  type: "date",
});
const ongoing = field("ongoing", "Ongoing", "مستمر", "Devam ediyor", {
  type: "flag",
});
const dates = [start, end, ongoing];
const venue = field(
  "venue",
  "Venue",
  "الجهة الناشرة أو المكان",
  "Mekân veya yayın yeri",
);
const started = field(
  "started_at",
  "Start date",
  "تاريخ البدء",
  "Başlangıç tarihi",
  { type: "date" },
);
const url = field("url", "Source URL", "رابط المصدر", "Kaynak bağlantısı", {
  type: "url",
});
const issuer = field("issuer", "Issuer", "جهة الإصدار", "Veren kuruluş");
const published = field(
  "published_at",
  "Publication date",
  "تاريخ النشر",
  "Yayın tarihi",
  { type: "date" },
);

export const domainFields: Record<EditorialKind, readonly Field[]> = {
  profile: [
    field(
      "email",
      "Approved public email",
      "البريد العام المعتمد",
      "Onaylı genel e-posta",
      { type: "email" },
    ),
  ],
  education: [
    field("institution", "Institution", "المؤسسة", "Kurum"),
    org,
    location,
    ...dates,
    verification,
  ],
  experience: [
    orgText,
    org,
    field("employment_type", "Employment type", "نوع العمل", "İstihdam türü"),
    location,
    ...dates,
    verification,
  ],
  leadership: [orgText, org, location, ...dates, verification],
  volunteering: [orgText, org, location, ...dates, verification],
  project: [
    relatedRecords,
    field("category", "Category", "الفئة", "Kategori", {
      options: [
        "artificial_intelligence",
        "web_platform",
        "education",
        "data_structures",
        "software_systems",
      ],
      defaultValue: "web_platform",
    }),
    field("maturity", "Project state", "حالة المشروع", "Proje durumu", {
      options: ["completed", "in_progress", "maintained", "archived"],
      defaultValue: "in_progress",
    }),
    field(
      "repository_url",
      "Repository URL",
      "رابط المستودع",
      "Depo bağlantısı",
      { type: "url" },
    ),
    field("live_url", "Public URL", "الرابط العام", "Genel bağlantı", {
      type: "url",
    }),
    field("started_year", "Start year", "سنة البدء", "Başlangıç yılı", {
      type: "number",
    }),
    field("ended_year", "End year", "سنة الانتهاء", "Bitiş yılı", {
      type: "number",
    }),
    verification,
  ],
  skill: [
    relatedRecords,
    field("category", "Category", "الفئة", "Kategori"),
    field("level", "Level (1–5)", "المستوى (1–5)", "Seviye (1–5)", {
      type: "number",
    }),
  ],
  language: [
    field("code", "Language code", "رمز اللغة", "Dil kodu"),
    field("level", "Proficiency", "مستوى الإتقان", "Yeterlilik"),
    verification,
  ],
  research: [
    relatedRecords,
    field("maturity", "Research state", "حالة البحث", "Araştırma durumu", {
      options: [
        "interest",
        "proposal",
        "experiment",
        "ongoing",
        "completed",
        "published",
      ],
      defaultValue: "interest",
    }),
    started,
    field(
      "completed_at",
      "Completion date",
      "تاريخ الإنجاز",
      "Tamamlanma tarihi",
      { type: "date" },
    ),
    venue,
    field("collaboration", "Collaboration", "التعاون", "İş birliği"),
    verification,
  ],
  publication: [
    relatedRecords,
    field("kind", "Publication type", "نوع المنشور", "Yayın türü", {
      options: ["journal", "conference", "preprint", "article", "book_chapter"],
      defaultValue: "article",
    }),
    field("doi", "DOI", "معرّف DOI", "DOI"),
    url,
    venue,
    published,
    verification,
  ],
  article: [
    relatedRecords,
    field("topic", "Topic", "الموضوع", "Konu"),
    field(
      "reading_minutes",
      "Reading minutes",
      "دقائق القراءة",
      "Okuma süresi",
      { type: "number" },
    ),
    published,
    field(
      "canonical_url",
      "Canonical URL",
      "الرابط الأساسي",
      "Kanonik bağlantı",
      { type: "url" },
    ),
    verification,
  ],
  credential: [
    relatedRecords,
    field("category", "Credential type", "نوع الاعتماد", "Belge türü", {
      options: ["certification", "training", "honor", "award", "achievement"],
      defaultValue: "certification",
    }),
    issuer,
    field("issued_at", "Issue date", "تاريخ الإصدار", "Verilme tarihi", {
      type: "date",
    }),
    field("expires_at", "Expiry date", "تاريخ الانتهاء", "Geçerlilik sonu", {
      type: "date",
    }),
    field(
      "credential_id",
      "Credential number",
      "رقم الاعتماد",
      "Belge numarası",
    ),
    field(
      "identifier_public",
      "Publish credential number",
      "نشر رقم الاعتماد",
      "Belge numarasını yayımla",
      { type: "flag" },
    ),
    field(
      "verification_url",
      "Verification or source URL",
      "رابط التحقق أو المصدر",
      "Doğrulama veya kaynak bağlantısı",
      { type: "url" },
    ),
    verification,
  ],
  achievement: [
    relatedRecords,
    issuer,
    field("awarded_at", "Award date", "تاريخ المنح", "Ödül tarihi", {
      type: "date",
    }),
    verification,
  ],
  conference: [
    relatedRecords,
    field("name", "Event name", "اسم الحدث", "Etkinlik adı"),
    field("role", "Participation role", "دور المشاركة", "Katılım rolü"),
    org,
    location,
    started,
    field("ended_at", "End date", "تاريخ الانتهاء", "Bitiş tarihi", {
      type: "date",
    }),
    url,
    verification,
  ],
  journey: [
    relatedRecords,
    field(
      "public_city",
      "Approved public city or region",
      "المدينة أو المنطقة المعتمدة للنشر",
      "Onaylı herkese açık şehir veya bölge",
    ),
    field("category", "Category", "الفئة", "Kategori", {
      options: [
        "education",
        "experience",
        "technical",
        "leadership",
        "volunteering",
        "community",
        "conference",
        "milestone",
      ],
      defaultValue: "milestone",
    }),
    orgText,
    org,
    privateLocation,
    field("start_year", "Start year", "سنة البدء", "Başlangıç yılı", {
      type: "number",
    }),
    field("end_year", "End year", "سنة الانتهاء", "Bitiş yılı", {
      type: "number",
    }),
    ongoing,
    verification,
  ],
  gallery: [
    relatedRecords,
    field("category", "Gallery category", "فئة المعرض", "Galeri kategorisi", {
      options: ["projects", "research", "events", "awards", "community"],
    }),
    field("captured_at", "Capture date", "تاريخ الالتقاط", "Çekim tarihi", {
      type: "date",
    }),
    privateLocation,
  ],
};

export function parseDomainFields(
  kind: EditorialKind,
  entries: Record<string, string | boolean>,
) {
  const result: Record<string, string | boolean | number | null> = {};
  for (const field of domainFields[kind]) {
    const incoming = entries[field.name];
    if (
      (field.type === "related" || field.name === "public_city") &&
      incoming === undefined
    )
      continue;
    if (field.type === "flag") {
      result[field.name] = incoming === true;
      continue;
    }
    if (typeof incoming !== "string" || incoming.length > 1000) return null;
    if (!incoming.trim()) {
      result[field.name] = field.defaultValue ?? null;
      continue;
    }
    if (field.options && !field.options.includes(incoming)) return null;
    if (
      field.name === "public_city" &&
      !/^\p{L}[\p{L}\p{M} .’'-]{0,79}$/u.test(incoming.trim())
    )
      return null;
    if (field.type === "related") {
      const ids = incoming.toLowerCase().split(",");
      if (ids.length > 20 || !ids.every((id) => z.uuid().safeParse(id).success))
        return null;
      result[field.name] = [...new Set(ids)].join(",");
      continue;
    }
    if (
      field.type === "url" &&
      (!incoming.startsWith("https://") || !isSafeRichLink(incoming))
    )
      return null;
    if (field.type === "date" && !z.iso.date().safeParse(incoming).success)
      return null;
    if (field.type === "organization" && !z.uuid().safeParse(incoming).success)
      return null;
    if (field.type === "email" && !z.email().safeParse(incoming).success)
      return null;
    if (field.type === "number") {
      if (!/^-?\d{1,6}$/.test(incoming)) return null;
      result[field.name] = Number(incoming);
    } else result[field.name] = incoming.trim();
  }
  return result;
}

import type { Locale } from "../locales";
import type { Database } from "../supabase/database.types";

type Kind = Database["app"]["Enums"]["content_kind"];
export type Audience = "professional" | "academic" | "skills";

export const researchMaturityLabels: Record<
  Database["app"]["Enums"]["research_maturity"],
  [string, string, string]
> = {
  interest: ["Interest", "اهتمام", "İlgi"],
  proposal: ["Proposal", "مقترح", "Öneri"],
  experiment: ["Experiment", "تجربة", "Deney"],
  ongoing: ["Ongoing", "جارٍ", "Devam ediyor"],
  completed: ["Completed", "مكتمل", "Tamamlandı"],
  published: ["Published", "منشور", "Yayımlandı"],
};

export function recordDetailPath(kind: string | null, slug: string | null) {
  if (!slug) return null;
  if (kind === "project") return `/projects/${slug}`;
  if (kind === "credential" || kind === "achievement")
    return `/credentials/${slug}`;
  if (kind === "research" || kind === "publication" || kind === "article")
    return `/research/${slug}`;
  if (kind === "skill") return `/skills#record-skill-${slug}`;
  if (kind === "gallery") return `/journey/gallery#record-gallery-${slug}`;
  if (
    kind === "experience" ||
    kind === "conference" ||
    kind === "journey" ||
    kind === "education" ||
    kind === "leadership" ||
    kind === "volunteering"
  )
    return `/journey#record-${kind}-${slug}`;
  return null;
}

export const portfolioTitles: Record<Audience, Record<Locale, string>> = {
  professional: {
    en: "Professional profile",
    ar: "الملف المهني",
    tr: "Profesyonel profil",
  },
  academic: {
    en: "Academic profile",
    ar: "الملف الأكاديمي",
    tr: "Akademik profil",
  },
  skills: { en: "Skills map", ar: "خريطة المهارات", tr: "Beceri haritası" },
};

export const portfolioSections = {
  education: ["Education", "التعليم", "Eğitim"],
  experience: [
    "Experience and internships",
    "الخبرة والتدريب العملي",
    "Deneyim ve stajlar",
  ],
  skill: [
    "Technical and professional skills",
    "المهارات التقنية والمهنية",
    "Teknik ve mesleki beceriler",
  ],
  language: ["Languages", "اللغات", "Diller"],
  project: ["Projects", "المشاريع", "Projeler"],
  credential: [
    "Credentials and training",
    "الشهادات والتدريب",
    "Belgeler ve eğitimler",
  ],
  achievement: ["Achievements", "الإنجازات", "Başarılar"],
  leadership: ["Leadership", "القيادة", "Liderlik"],
  volunteering: ["Volunteering", "التطوع", "Gönüllülük"],
  research: ["Research", "البحث العلمي", "Araştırma"],
  publication: ["Publications", "المنشورات", "Yayınlar"],
  article: ["Articles", "المقالات", "Yazılar"],
  conference: [
    "Conferences and seminars",
    "المؤتمرات والندوات",
    "Konferans ve seminerler",
  ],
} as const satisfies Partial<Record<Kind, readonly string[]>>;

export const audienceKinds = {
  professional: [
    "education",
    "experience",
    "skill",
    "project",
    "credential",
    "achievement",
    "leadership",
    "volunteering",
  ],
  academic: [
    "education",
    "research",
    "publication",
    "conference",
    "article",
    "achievement",
    "credential",
    "project",
    "skill",
  ],
  skills: ["skill", "language"],
} as const satisfies Record<
  Audience,
  readonly (keyof typeof portfolioSections)[]
>;

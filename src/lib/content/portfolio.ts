import type { Locale } from "../locales";
import type { Database } from "../supabase/database.types";

type Kind = Database["app"]["Enums"]["content_kind"];
export type Audience = "professional" | "academic" | "skills";

export function recordDetailPath(kind: string | null, slug: string | null) {
  if (!slug) return null;
  if (kind === "project") return `/projects/${slug}`;
  if (kind === "credential" || kind === "achievement")
    return `/credentials/${slug}`;
  if (kind === "research" || kind === "publication" || kind === "article")
    return `/research/${slug}`;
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

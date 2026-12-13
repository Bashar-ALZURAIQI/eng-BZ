import type { Locale } from "../locales";

export function phrase(locale: Locale, en: string, ar: string, tr: string) {
  return { en, ar, tr }[locale];
}

export function rowLabel(
  locale: Locale,
  row: readonly [string, string, string, string],
) {
  return phrase(locale, row[1], row[2], row[3]);
}

export const modules = [
  ["", "Overview", "نظرة عامة", "Genel bakış"],
  ["content", "Content", "المحتوى", "İçerik"],
  ["github", "GitHub imports", "استيراد GitHub", "GitHub içe aktarımları"],
  ["contact", "Contact Center", "مركز التواصل", "İletişim merkezi"],
  ["card", "Digital card", "البطاقة الرقمية", "Dijital kart"],
  ["appearance", "Appearance & motion", "المظهر والحركة", "Görünüm ve hareket"],
  ["portrait", "Portrait", "الصورة الشخصية", "Portre"],
  ["vault", "Private Vault", "الخزنة الخاصة", "Özel kasa"],
  ["cv", "CV Studio", "استوديو السيرة الذاتية", "Özgeçmiş Stüdyosu"],
  [
    "portfolio",
    "Portfolio Studio",
    "استوديو الملفات الشخصية",
    "Portföy Stüdyosu",
  ],
  ["seo", "SEO", "تهيئة البحث", "SEO"],
  ["activity", "Activity", "النشاط", "Etkinlik"],
  ["security", "Security Center", "مركز الأمان", "Güvenlik Merkezi"],
  ["settings", "Settings", "الإعدادات", "Ayarlar"],
] as const;

export function adminHref(locale: Locale, section = "") {
  return `/${locale}/owner/admin${section ? `/${section}` : ""}`;
}

export const futureModules = [
  ["08", "CV Studio", "استوديو السيرة الذاتية", "Özgeçmiş stüdyosu"],
  ["09", "Expanded profiles", "الملفات الموسّعة", "Genişletilmiş profiller"],
  [
    "10",
    "GitHub, contact, card and search",
    "GitHub والتواصل والبطاقة والبحث",
    "GitHub, iletişim, kart ve arama",
  ],
  [
    "11",
    "AI and Knowledge Graph",
    "المساعد وخريطة المعرفة",
    "Yapay zekâ ve bilgi grafiği",
  ],
  ["12", "Analytics and PWA", "التحليلات وتطبيق الويب", "Analitik ve PWA"],
  ["13–15", "Production operations", "تشغيل الإنتاج", "Üretim operasyonları"],
] as const;

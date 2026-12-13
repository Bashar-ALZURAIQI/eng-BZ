import { phrase, rowLabel } from "../../lib/admin/labels";
import { isLocale, type Locale } from "../../lib/locales";

const values = [
  ["unverified", "Unverified", "غير متحقق منه", "Doğrulanmamış"],
  ["source_derived", "Source-derived", "مستند إلى مصدر", "Kaynaktan alınmış"],
  ["verified", "Verified", "متحقق منه", "Doğrulanmış"],
  [
    "artificial_intelligence",
    "Artificial intelligence",
    "الذكاء الاصطناعي",
    "Yapay zekâ",
  ],
  ["web_platform", "Web platform", "منصة ويب", "Web platformu"],
  ["education", "Education", "التعليم", "Eğitim"],
  ["data_structures", "Data structures", "هياكل البيانات", "Veri yapıları"],
  [
    "software_systems",
    "Software systems",
    "أنظمة البرمجيات",
    "Yazılım sistemleri",
  ],
  ["completed", "Completed", "مكتمل", "Tamamlandı"],
  ["in_progress", "In progress", "قيد التنفيذ", "Devam ediyor"],
  ["maintained", "Maintained", "قيد الصيانة", "Bakımı sürüyor"],
  ["archived", "Archived", "مؤرشف", "Arşivlendi"],
  ["draft", "Draft", "مسودة", "Taslak"],
  ["interest", "Exploring", "قيد الاستكشاف", "Araştırılıyor"],
  ["proposal", "Proposal", "مقترح", "Öneri"],
  ["experiment", "Experiment", "تجربة", "Deney"],
  ["ongoing", "Ongoing", "مستمر", "Sürüyor"],
  ["published", "Published", "منشور", "Yayımlandı"],
  ["journal", "Journal", "دورية", "Dergi"],
  ["conference", "Conference", "مؤتمر", "Konferans"],
  ["preprint", "Preprint", "مسودة ما قبل النشر", "Ön baskı"],
  ["article", "Article", "مقال", "Makale"],
  ["book_chapter", "Book chapter", "فصل في كتاب", "Kitap bölümü"],
  ["certification", "Certification", "شهادة اعتماد", "Sertifika"],
  ["training", "Training", "تدريب", "Eğitim"],
  ["honor", "Honor", "تكريم", "Onur belgesi"],
  ["award", "Award", "جائزة", "Ödül"],
  ["achievement", "Achievement", "إنجاز", "Başarı"],
  ["experience", "Experience", "الخبرة", "Deneyim"],
  ["technical", "Technical", "تقني", "Teknik"],
  ["leadership", "Leadership", "القيادة", "Liderlik"],
  ["volunteering", "Volunteering", "التطوع", "Gönüllülük"],
  ["community", "Community", "المجتمع", "Topluluk"],
  ["milestone", "Milestone", "محطة في المسيرة", "Dönüm noktası"],
  ["projects", "Projects", "المشاريع", "Projeler"],
  ["research", "Research", "الأبحاث", "Araştırma"],
  ["events", "Events", "الفعاليات", "Etkinlikler"],
  ["awards", "Awards", "الجوائز", "Ödüller"],
] as const;

export function editorialValue(locale: Locale, value: string) {
  const label = values.find(([key]) => key === value);
  return label
    ? rowLabel(locale, label)
    : phrase(locale, "Unknown value", "قيمة غير معروفة", "Bilinmeyen değer");
}

export function snapshotTitles(
  snapshot: unknown,
): { locale: Locale; title: string }[] {
  if (
    !snapshot ||
    typeof snapshot !== "object" ||
    !("translations" in snapshot) ||
    !Array.isArray(snapshot.translations)
  )
    return [];

  return snapshot.translations.flatMap((entry: unknown) =>
    entry &&
    typeof entry === "object" &&
    "locale" in entry &&
    "title" in entry &&
    typeof entry.locale === "string" &&
    isLocale(entry.locale) &&
    typeof entry.title === "string" &&
    entry.title.trim()
      ? [{ locale: entry.locale, title: entry.title }]
      : [],
  );
}

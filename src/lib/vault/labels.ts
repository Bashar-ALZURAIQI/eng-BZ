import { phrase, rowLabel } from "../admin/labels";
import type { Locale } from "../locales";

export const vaultBuckets = [
  ["eng-bz-originals", "Originals", "الأصول", "Orijinaller"],
  [
    "eng-bz-portraits",
    "Portrait sources",
    "مصادر الصور الشخصية",
    "Portre kaynakları",
  ],
  [
    "eng-bz-public-media",
    "Public renditions",
    "النسخ المعدّة للنشر",
    "Yayın için hazırlanan sürümler",
  ],
  [
    "eng-bz-private-exports",
    "Private exports",
    "التصديرات الخاصة",
    "Özel dışa aktarımlar",
  ],
  [
    "eng-bz-shared-documents",
    "Shared documents",
    "المستندات المشتركة",
    "Paylaşılan belgeler",
  ],
] as const;

export const vaultKinds = [
  ["image", "Image", "صورة", "Görüntü"],
  ["document", "PDF document", "مستند PDF", "PDF belgesi"],
  ["portrait", "Portrait source", "مصدر الصورة الشخصية", "Portre kaynağı"],
] as const;

export const vaultStatuses = [
  ["draft", "Draft", "مسودة", "Taslak"],
  ["approved", "Approved", "معتمد", "Onaylı"],
  ["archived", "Archived", "مؤرشف", "Arşiv"],
  ["withdrawn", "Withdrawn", "مسحوب", "Geri çekildi"],
] as const;

export const vaultValidation = [
  ["pending", "Pending validation", "بانتظار التحقق", "Doğrulama bekliyor"],
  ["validated", "Validated", "متحقق", "Doğrulandı"],
  ["rejected", "Rejected", "مرفوض", "Reddedildi"],
  ["deletion_pending", "Deletion pending", "بانتظار الحذف", "Silme bekliyor"],
] as const;

export const vaultScan = [
  ["not_scanned", "Not scanned", "غير مفحوص", "Taranmadı"],
  [
    "unavailable",
    "Scanner unavailable",
    "الفاحص غير متاح",
    "Tarayıcı kullanılamıyor",
  ],
  ["scanned_clean", "Scanned clean", "مفحوص ونظيف", "Taranıp temiz"],
] as const;

export const vaultSorts = [
  ["newest", "Newest first", "الأحدث أولًا", "En yeni"],
  ["oldest", "Oldest first", "الأقدم أولًا", "En eski"],
  ["largest", "Largest first", "الأكبر أولًا", "En büyük"],
  ["name", "File name", "اسم الملف", "Dosya adı"],
] as const;

export function vaultLabel(
  locale: Locale,
  rows: readonly (readonly [string, string, string, string])[],
  key: string,
) {
  const row =
    rows.find(([value]) => value === key) ?? ([key, key, key, key] as const);
  return rowLabel(locale, row);
}

export function formatBytes(locale: Locale, value: number) {
  const megabytes = value / 1024 / 1024;
  if (megabytes >= 1)
    return `${new Intl.NumberFormat(locale, {
      maximumFractionDigits: megabytes < 10 ? 1 : 0,
    }).format(megabytes)} ${phrase(locale, "MB", "ميغابايت", "MB")}`;
  const kilobytes = value / 1024;
  return `${new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
  }).format(kilobytes)} ${phrase(locale, "KB", "كيلوبايت", "KB")}`;
}

export function formatDate(locale: Locale, value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

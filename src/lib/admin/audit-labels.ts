import type { Locale } from "../locales.ts";
import { phrase } from "./labels.ts";

const entities: Record<string, [string, string, string]> = {
  content_item: ["Content record", "سجل محتوى", "İçerik kaydı"],
  organization: ["Organization", "مؤسسة", "Kuruluş"],
  media_asset: ["Vault asset", "ملف في الخزنة", "Kasa varlığı"],
  share_link: ["Sharing link", "رابط مشاركة", "Paylaşım bağlantısı"],
  storage_object: ["Storage object", "عنصر تخزين", "Depolama nesnesi"],
  site_setting: ["Site setting", "إعداد الموقع", "Site ayarı"],
  appearance_revision: [
    "Appearance revision",
    "إصدار المظهر",
    "Görünüm sürümü",
  ],
  seo_revision: ["SEO revision", "إصدار تهيئة البحث", "SEO sürümü"],
  portrait_revision: [
    "Portrait revision",
    "إصدار الصورة الشخصية",
    "Portre sürümü",
  ],
  cv_profile: ["CV profile", "ملف السيرة الذاتية", "Özgeçmiş profili"],
  cv_version: ["CV version", "إصدار السيرة الذاتية", "Özgeçmiş sürümü"],
  cv_export: [
    "CV export",
    "ملف تصدير السيرة الذاتية",
    "Özgeçmiş dışa aktarımı",
  ],
  portfolio_audience: [
    "Portfolio audience",
    "جمهور الملف الشخصي",
    "Portföy kitlesi",
  ],
  import_staging_record: [
    "Staged import",
    "سجل استيراد للمراجعة",
    "İnceleme bekleyen içe aktarım",
  ],
  business_card_revision: [
    "Digital card revision",
    "إصدار البطاقة الرقمية",
    "Dijital kart sürümü",
  ],
  contact_message: ["Contact message", "رسالة تواصل", "İletişim mesajı"],
};

export function auditEntityLabel(locale: Locale, code: string) {
  return Object.hasOwn(entities, code)
    ? phrase(locale, ...entities[code])
    : code;
}

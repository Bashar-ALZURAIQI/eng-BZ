import { phrase } from "../../lib/admin/labels.ts";
import { auditEntityLabel } from "../../lib/admin/audit-labels.ts";
import type { Locale } from "../../lib/locales.ts";

type Label = [string, string, string];
export function auditRecordLabel(locale: Locale, key: string) {
  return key === "contact_reply"
    ? phrase(locale, "Contact reply", "رد على رسالة تواصل", "İletişim yanıtı")
    : auditEntityLabel(locale, key);
}
const actions: Record<string, Label> = {
  create: ["Created", "إنشاء", "Oluşturuldu"],
  duplicate: ["Duplicated", "إنشاء نسخة", "Çoğaltıldı"],
  edit: ["Edited", "تعديل", "Düzenlendi"],
  update: ["Updated", "تحديث", "Güncellendi"],
  save: ["Draft saved", "حفظ مسودة", "Taslak kaydedildi"],
  draft: ["Draft saved", "حفظ مسودة", "Taslak kaydedildi"],
  review: ["Reviewed", "مراجعة", "İncelendi"],
  publish: ["Published", "نشر", "Yayımlandı"],
  withdraw: ["Withdrawn", "سحب النشر", "Yayından kaldırıldı"],
  unpublish: ["Withdrawn", "سحب النشر", "Yayından kaldırıldı"],
  approve: ["Approved", "اعتماد", "Onaylandı"],
  approved: ["Approved", "اعتماد", "Onaylandı"],
  reject: ["Rejected", "رفض", "Reddedildi"],
  rejected: ["Rejected", "رفض", "Reddedildi"],
  restore: ["Restored", "استعادة", "Geri yüklendi"],
  restore_version: [
    "Version restored as draft",
    "استعادة الإصدار كمسودة",
    "Sürüm taslak olarak geri yüklendi",
  ],
  baseline: ["Baseline restored", "استعادة خط الأساس", "Temel geri yüklendi"],
  archive: ["Archived", "أرشفة", "Arşivlendi"],
  revoke: ["Access revoked", "إلغاء الوصول", "Erişim iptal edildi"],
  upload: ["Uploaded", "رفع ملف", "Yüklendi"],
  derive: ["Derivative prepared", "إعداد نسخة مشتقة", "Türev hazırlandı"],
  rendition: ["Rendition registered", "تسجيل نسخة مشتقة", "Türev kaydedildi"],
  export: ["Exported", "تصدير", "Dışa aktarıldı"],
  delete_draft: ["Draft deleted", "حذف المسودة", "Taslak silindi"],
  project_draft: [
    "Project draft created",
    "إنشاء مسودة مشروع",
    "Proje taslağı oluşturuldu",
  ],
  workflow: ["Follow-up updated", "تحديث المتابعة", "Takip güncellendi"],
  read: ["Marked as read", "تحديد كمقروء", "Okundu olarak işaretlendi"],
  unread: [
    "Marked as unread",
    "تحديد كغير مقروء",
    "Okunmadı olarak işaretlendi",
  ],
  categorize: ["Category changed", "تغيير الفئة", "Kategori değiştirildi"],
  spam: ["Marked as spam", "تصنيف كبريد مزعج", "Spam olarak işaretlendi"],
  failed: ["Failed", "فشل", "Başarısız"],
  unknown: ["Outcome unconfirmed", "النتيجة غير مؤكدة", "Sonuç doğrulanmadı"],
  accepted: [
    "Accepted for delivery",
    "قبول للتسليم",
    "Teslimat için kabul edildi",
  ],
  delivered: ["Delivered", "تم التسليم", "Teslim edildi"],
  queue: ["Reply queued", "وضع الرد في قائمة الانتظار", "Yanıt kuyruğa alındı"],
  retry: [
    "Delivery retried",
    "إعادة محاولة التسليم",
    "Teslimat yeniden denendi",
  ],
  replace: ["Replaced", "استبدال", "Değiştirildi"],
  "vault.share.create": [
    "Share link created",
    "إنشاء رابط مشاركة",
    "Paylaşım bağlantısı oluşturuldu",
  ],
  "vault.delete.stage": [
    "File deletion prepared",
    "تجهيز حذف الملف",
    "Dosya silme işlemi hazırlandı",
  ],
  "vault.delete.finish": ["File deleted", "حذف الملف", "Dosya silindi"],
  "vault.orphan.stage": [
    "Orphan cleanup prepared",
    "تجهيز تنظيف العنصر اليتيم",
    "Sahipsiz nesne temizliği hazırlandı",
  ],
  "vault.orphan.finish": [
    "Orphan cleanup completed",
    "اكتمال تنظيف العنصر اليتيم",
    "Sahipsiz nesne temizliği tamamlandı",
  ],
  "vault.attachment.authorize": [
    "Attachment authorized",
    "السماح بإرفاق الملف",
    "Ek kullanımı yetkilendirildi",
  ],
  "cv.verify.enable": [
    "CV verification enabled",
    "تفعيل التحقق من السيرة",
    "Özgeçmiş doğrulaması etkinleştirildi",
  ],
  "cv.verify.disable": [
    "CV verification disabled",
    "تعطيل التحقق من السيرة",
    "Özgeçmiş doğrulaması kapatıldı",
  ],
};

export function auditEventLabel(locale: Locale, key: string) {
  const suffix = key.split(".").at(-1) ?? "";
  const label = Object.hasOwn(actions, key)
    ? actions[key]
    : Object.hasOwn(actions, suffix)
      ? actions[suffix]
      : null;
  const tone:
    "danger" | "warning" | "approval" | "publish" | "create" | "change" =
    /^(failed|rejected|reject|delete_draft)$/.test(suffix)
      ? "danger"
      : /^(unknown|revoke|archive|withdraw|unpublish|spam|stage)$/.test(suffix)
        ? "warning"
        : /^(approve|approved|review|delivered)$/.test(suffix)
          ? "approval"
          : suffix === "publish"
            ? "publish"
            : /^(create|draft|duplicate|upload|project_draft)$/.test(suffix)
              ? "create"
              : "change";
  return {
    label: label
      ? phrase(locale, ...label)
      : phrase(locale, "Recorded action", "إجراء مسجّل", "Kaydedilen işlem"),
    tone,
  };
}

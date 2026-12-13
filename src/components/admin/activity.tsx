import type { z } from "zod";
import { adminHref, phrase } from "../../lib/admin/labels";
import type { adminActivitySchema } from "../../lib/admin/data";
import type { Locale } from "../../lib/locales";
import { auditEntityLabel } from "../../lib/admin/audit-labels";
import { ActivityTime } from "./activity-time";
import { AdminIcon } from "./admin-icon";

const activityLabels: Record<string, [string, string, string]> = {
  publish: ["Published", "نُشر", "Yayımlandı"],
  unpublish: ["Withdrawn", "سُحب النشر", "Yayından kaldırıldı"],
  create: ["Created", "أُنشئ", "Oluşturuldu"],
  edit: ["Edited", "عُدّل", "Düzenlendi"],
  review: ["Reviewed", "رُوجع", "İncelendi"],
  archive: ["Archived", "أُرشف", "Arşivlendi"],
  restore: ["Restored", "استُعيد", "Geri yüklendi"],
  baseline: ["Baseline restored", "استُعيد الأساس", "Temel geri yüklendi"],
  restore_version: [
    "Version restored as draft",
    "استُعيد الإصدار كمسودة",
    "Sürüm taslak olarak geri yüklendi",
  ],
  withdraw: ["Withdrawn", "سُحب النشر", "Yayından kaldırıldı"],
  update: ["Updated", "حُدّث", "Güncellendi"],
  spam: ["Marked as spam", "صُنّف بريداً مزعجاً", "Spam olarak işaretlendi"],
  workflow: ["Follow-up updated", "حُدّثت المتابعة", "Takip güncellendi"],
  approve: ["Approved", "اعتُمد", "Onaylandı"],
  reject: ["Rejected", "رُفض", "Reddedildi"],
  upload: ["Uploaded", "رُفع", "Yüklendi"],
  export: ["Exported", "صُدّر", "Dışa aktarıldı"],
  save: ["Draft saved", "حُفظت المسودة", "Taslak kaydedildi"],
  draft: ["Draft saved", "حُفظت المسودة", "Taslak kaydedildi"],
  approved: ["Approved", "اعتُمد", "Onaylandı"],
  rejected: ["Rejected", "رُفض", "Reddedildi"],
  derive: ["Derivative prepared", "أُعدّت نسخة مشتقة", "Türev hazırlandı"],
  replace: ["Replaced", "استُبدل", "Değiştirildi"],
  read: ["Marked as read", "عُلّم كمقروء", "Okundu olarak işaretlendi"],
  unread: ["Marked as unread", "عُلّم كغير مقروء", "Okunmadı olarak işaretlendi"],
  categorize: ["Category changed", "غُيّرت الفئة", "Kategori değiştirildi"],
  project_draft: [
    "Project draft created",
    "أُنشئت مسودة مشروع",
    "Proje taslağı oluşturuldu",
  ],
  delete_draft: ["Draft deleted", "حُذفت المسودة", "Taslak silindi"],
  revoke: ["Access revoked", "أُلغي الوصول", "Erişim iptal edildi"],
};

function activityLabel(locale: Locale, action: string) {
  const suffix = action.split(".").at(-1) ?? "";
  return Object.hasOwn(activityLabels, suffix)
    ? phrase(locale, ...activityLabels[suffix])
    : action;
}

export function AdminActivity({
  locale,
  events,
  details = false,
  timeline = false,
}: {
  locale: Locale;
  events: z.infer<typeof adminActivitySchema> | null;
  details?: boolean;
  timeline?: boolean;
}) {
  if (!events)
    return (
      <p role="status">
        {phrase(
          locale,
          "Activity is unavailable.",
          "يتعذر تحميل النشاط.",
          "Etkinlik yüklenemedi.",
        )}
      </p>
    );
  if (events.length === 0)
    return (
      <p>
        {phrase(
          locale,
          "There is no recorded activity yet.",
          "لا يوجد نشاط مسجّل بعد.",
          "Henüz kayıtlı etkinlik yok.",
        )}
      </p>
    );
  return (
    <ul className={timeline ? "admin-activity b3-timeline" : "admin-activity"}>
      {events.map((event) => (
        <li key={event.id}>
          {timeline && (
            <span className="b3-icon">
              <AdminIcon
                name={
                  event.action.startsWith("vault.")
                    ? "vault"
                    : event.action.startsWith("contact.")
                      ? "contact"
                      : event.action.startsWith("github.")
                        ? "github"
                        : "activity"
                }
              />
            </span>
          )}
          <strong>
            {timeline && activityLabel(locale, event.action) === event.action
              ? phrase(
                  locale,
                  "Activity recorded",
                  "سُجّل نشاط",
                  "Etkinlik kaydedildi",
                )
              : activityLabel(locale, event.action)}
          </strong>
          <span>
            <bdi>{auditEntityLabel(locale, event.entity_type)}</bdi>
            {event.actor && (
              <>
                {" "}
                · <bdi>{event.actor}</bdi>
              </>
            )}
          </span>
          <ActivityTime locale={locale} value={event.created_at} />
          {details && (
            <details>
              <summary>
                {phrase(
                  locale,
                  "Event details",
                  "تفاصيل الحدث",
                  "Etkinlik ayrıntıları",
                )}
              </summary>
              <dl>
                <dt>
                  {phrase(locale, "Action code", "رمز الإجراء", "İşlem kodu")}
                </dt>
                <dd>
                  <bdi>{event.action}</bdi>
                </dd>
                <dt>
                  {phrase(locale, "Event ID", "معرّف الحدث", "Etkinlik kimliği")}
                </dt>
                <dd>
                  <bdi>{event.id}</bdi>
                </dd>
                {event.entity_id && (
                  <>
                    <dt>
                      {phrase(
                        locale,
                        "Record ID",
                        "معرّف السجل",
                        "Kayıt kimliği",
                      )}
                    </dt>
                    <dd>
                      <bdi>{event.entity_id}</bdi>
                    </dd>
                  </>
                )}
              </dl>
              {event.entity_id &&
                (event.entity_type === "content_item" ||
                  event.entity_type === "media_asset") && (
                  <a
                    className="ui-link"
                    href={adminHref(
                      locale,
                      (event.entity_type === "content_item"
                        ? "content/"
                        : "vault/") + event.entity_id,
                    )}
                  >
                    {phrase(locale, "Open record", "فتح السجل", "Kaydı aç")}
                  </a>
                )}
            </details>
          )}
        </li>
      ))}
    </ul>
  );
}

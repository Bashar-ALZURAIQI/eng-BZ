import type { z } from "zod";
import { adminHref, phrase } from "../../lib/admin/labels";
import type { adminActivitySchema } from "../../lib/admin/data";
import type { Locale } from "../../lib/locales";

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
};

export function AdminActivity({
  locale,
  events,
  details = false,
}: {
  locale: Locale;
  events: z.infer<typeof adminActivitySchema> | null;
  details?: boolean;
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
  const dates = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
  return (
    <ul className="admin-activity">
      {events.map((event) => (
        <li key={event.id}>
          <strong>
            {activityLabels[event.action.split(".").at(-1) ?? ""]
              ? phrase(
                  locale,
                  ...activityLabels[event.action.split(".").at(-1) ?? ""],
                )
              : event.action}
          </strong>
          <span>
            {event.entity_type}
            {event.actor && (
              <>
                {" "}
                · <bdi>{event.actor}</bdi>
              </>
            )}
          </span>
          <time dateTime={event.created_at}>
            {dates.format(new Date(event.created_at))} <bdi>UTC</bdi>
          </time>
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

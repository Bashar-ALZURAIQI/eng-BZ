import type { z } from "zod";
import { phrase } from "../../lib/admin/labels";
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
};

export function AdminActivity({
  locale,
  events,
}: {
  locale: Locale;
  events: z.infer<typeof adminActivitySchema> | null;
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
        </li>
      ))}
    </ul>
  );
}

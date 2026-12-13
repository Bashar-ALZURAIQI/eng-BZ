import "server-only";

import { z } from "zod";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";
import { ownerCopy } from "../../lib/owner/copy";
import type { requireOwnerPage } from "../../lib/owner/pages";
import { ownerPath } from "../../lib/owner/policy";
import { ActivityTime } from "./activity-time";

const pageSchema = z.object({
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  events: z.array(
    z.object({
      action: z.string(),
      occurred_at: z.iso.datetime({ offset: true }),
    }),
  ),
});

export async function SecurityActivity({
  locale,
  client,
  action,
  page,
}: {
  locale: Locale;
  client: Awaited<ReturnType<typeof requireOwnerPage>>["client"];
  action?: string | string[];
  page?: string | string[];
}) {
  const copy = ownerCopy[locale];
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const filter =
    typeof action === "string" && Object.hasOwn(copy.events, action)
      ? action
      : "";
  const p_page =
    typeof page === "string" && /^[1-9][0-9]{0,7}$/.test(page)
      ? Number(page)
      : 1;
  const response = await client.rpc("owner_security_activity_page", {
    p_action: filter,
    p_page,
  });
  const activity = pageSchema.safeParse(response.data).data;
  const root = ownerPath(locale, "security");
  const href = (next: number) =>
    root + "?" + new URLSearchParams({ action: filter, page: String(next) });
  const format = new Intl.NumberFormat(locale);
  return (
    <section className="owner-panel">
      <h2 className="ui-heading ui-heading--3">{copy.recent}</h2>
      <form action={root} method="get" className="owner-form">
        <label>
          <span id="security-event-type">
            {t("Security event", "الحدث الأمني", "Güvenlik olayı")}
          </span>
          <select
            name="action"
            aria-labelledby="security-event-type"
            defaultValue={filter}
          >
            <option value="">
              {t("All events", "كل الأحداث", "Tüm olaylar")}
            </option>
            {Object.entries(copy.events).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="ui-button ui-button--outline">
          {t("Apply filter", "تطبيق التصفية", "Filtreyi uygula")}
        </button>
      </form>
      {!activity ? (
        <p role="status">{copy.activityUnavailable}</p>
      ) : activity.events.length === 0 ? (
        <p>{copy.noEvents}</p>
      ) : (
        <ul className="owner-activity">
          {activity.events.map(({ action: code, occurred_at }, index) => (
            <li key={`${occurred_at}-${index}`}>
              <span>
                {copy.events[code as keyof typeof copy.events] ?? copy.recent}
              </span>
              <ActivityTime locale={locale} value={occurred_at} />
            </li>
          ))}
        </ul>
      )}
      {activity && activity.total > 10 && (
        <nav
          className="admin-inline"
          aria-label={t(
            "Security activity pages",
            "صفحات النشاط الأمني",
            "Güvenlik etkinliği sayfaları",
          )}
        >
          {activity.page > 1 && (
            <a className="ui-link" href={href(activity.page - 1)}>
              {t("Previous", "السابق", "Önceki")}
            </a>
          )}
          <span>
            {format.format(activity.page)} /{" "}
            {format.format(Math.ceil(activity.total / 10))}
          </span>
          {activity.page * 10 < activity.total && (
            <a className="ui-link" href={href(activity.page + 1)}>
              {t("Next", "التالي", "Sonraki")}
            </a>
          )}
        </nav>
      )}
      <a className="ui-link" href={ownerPath(locale, "recovery")}>
        {copy.recovery}
      </a>
    </section>
  );
}

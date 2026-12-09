import { AdminActivity } from "../../../../components/admin/activity";
import {
  adminActivitySchema,
  adminMetricsSchema,
  adminRead,
} from "../../../../lib/admin/data";
import { adminHref, phrase, rowLabel } from "../../../../lib/admin/labels";
import { ownerLocale, type OwnerPageProps } from "../../../../lib/owner/pages";
import { ownerPath } from "../../../../lib/owner/policy";

const metrics = [
  ["total", "Total records", "إجمالي السجلات", "Toplam kayıt"],
  ["published", "Published", "منشور", "Yayında"],
  ["drafts", "Drafts", "المسودات", "Taslaklar"],
  ["translations", "Need translations", "تحتاج إلى ترجمات", "Çeviri bekliyor"],
  ["pendingReview", "Need review", "تحتاج إلى مراجعة", "İnceleme bekliyor"],
  ["ready", "Reviewed", "مراجعة مكتملة", "İncelendi"],
  ["projects", "Projects", "المشاريع", "Projeler"],
  ["credentials", "Credentials", "الشهادات", "Belgeler"],
  ["research", "Research", "الأبحاث", "Araştırmalar"],
] as const;

export default async function AdminOverview({ params }: OwnerPageProps) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const [summary, activity] = await Promise.all([
    client.rpc("admin_overview"),
    client.rpc("admin_recent_activity"),
  ]);
  const counts = adminMetricsSchema.safeParse(summary.data);
  const events = adminActivitySchema.safeParse(activity.data);
  const format = new Intl.NumberFormat(locale);
  const unavailable = phrase(
    locale,
    "Unavailable",
    "غير متاح",
    "Kullanılamıyor",
  );

  return (
    <>
      <header className="admin-heading">
        <div>
          <h1>
            {phrase(
              locale,
              "Command Center",
              "مركز الإدارة",
              "Yönetim merkezi",
            )}
          </h1>
          <p>
            {phrase(
              locale,
              "Review editorial readiness and manage the site.",
              "راجع جاهزية المحتوى وأدِر الموقع.",
              "İçerik hazırlığını inceleyin ve siteyi yönetin.",
            )}
          </p>
        </div>
        <div className="admin-inline">
          <a
            className="ui-button"
            href={`${adminHref(locale, "content")}?create=1`}
          >
            {phrase(locale, "Create record", "إنشاء سجل", "Kayıt oluştur")}
          </a>
          <a
            className="ui-button ui-button--outline"
            href={ownerPath(locale, "security")}
          >
            {phrase(
              locale,
              "Security Center",
              "مركز الأمان",
              "Güvenlik Merkezi",
            )}
          </a>
        </div>
      </header>
      <dl className="admin-metrics">
        {metrics.map((metric) => (
          <div className="admin-card" key={metric[0]}>
            <dt>{rowLabel(locale, metric)}</dt>
            <dd>
              {counts.success
                ? format.format(counts.data[metric[0]])
                : unavailable}
            </dd>
          </div>
        ))}
      </dl>
      <section className="admin-card">
        <div className="admin-heading">
          <h2>
            {phrase(locale, "Recent activity", "النشاط الأخير", "Son etkinlik")}
          </h2>
          <a className="ui-link" href={adminHref(locale, "activity")}>
            {phrase(
              locale,
              "View activity",
              "عرض النشاط",
              "Etkinliği görüntüle",
            )}
          </a>
        </div>
        <AdminActivity
          locale={locale}
          events={events.success ? events.data.slice(0, 6) : null}
        />
      </section>
    </>
  );
}

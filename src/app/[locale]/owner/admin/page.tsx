import { AdminActivity } from "../../../../components/admin/activity";
import { z } from "zod";
import {
  adminActivitySchema,
  adminMetricsSchema,
  adminRead,
} from "../../../../lib/admin/data";
import { adminHref, phrase, rowLabel } from "../../../../lib/admin/labels";
import { ownerLocale, type OwnerPageProps } from "../../../../lib/owner/pages";
import { ownerPath } from "../../../../lib/owner/policy";
import { ownerCopy } from "../../../../lib/owner/copy";
import { localeHref } from "../../../../lib/site";
import { readVaultUsage } from "../../../../lib/vault/data";
import { formatBytes } from "../../../../lib/vault/labels";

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

export default async function AdminOverview({
  params,
  searchParams,
}: OwnerPageProps) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const { notice } = await searchParams;
  const [summary, activity, usage, unread, github] = await Promise.all([
    client.rpc("admin_overview"),
    client.rpc("admin_recent_activity"),
    readVaultUsage(client),
    client.rpc("contact_inbox", {
      p_query: "",
      p_category: "",
      p_status: "new",
      p_offset: 0,
    }),
    client.rpc("github_review_queue"),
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
  const messages = z
    .array(z.object({ id: z.uuid(), subject: z.string() }))
    .safeParse(unread.data).data;
  const repositories = z
    .array(
      z.object({
        name: z.string(),
        status: z.string(),
        decision: z.string().nullable(),
      }),
    )
    .safeParse(github.data).data;
  const syncStatus: Record<string, string> = {
    fetching: phrase(locale, "Fetching", "جارٍ الجلب", "Alınıyor"),
    ready: phrase(locale, "Fetched", "تم الجلب", "Alındı"),
    ineligible: phrase(locale, "Ineligible", "غير مؤهل", "Uygun değil"),
    rate_limited: phrase(
      locale,
      "Rate limited",
      "بلغ حد الطلبات",
      "İstek sınırına ulaşıldı",
    ),
    unavailable,
  };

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
            className="ui-button ui-button--outline"
            href={localeHref(locale, "")}
            target="_blank"
            rel="noopener noreferrer"
          >
            {phrase(
              locale,
              "Preview public site",
              "معاينة الموقع العام",
              "Genel siteyi önizle",
            )}
          </a>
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
      {notice === "verified" && (
        <p className="owner-message" role="status">
          {ownerCopy[locale].verified}
        </p>
      )}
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
      <div className="admin-field-grid admin-overview-panels">
        <section className="admin-card">
          <h2>
            {phrase(
              locale,
              "Storage budget",
              "ميزانية التخزين",
              "Depolama bütçesi",
            )}
          </h2>
          {usage ? (
            <>
              <p>
                {formatBytes(locale, usage.budgetBytes)} /{" "}
                {formatBytes(locale, usage.hardBytes)}
              </p>
              <meter
                aria-label={phrase(
                  locale,
                  "Used storage",
                  "التخزين المستخدم",
                  "Kullanılan depolama",
                )}
                min={0}
                max={Math.max(1, usage.hardBytes)}
                value={Math.min(usage.budgetBytes, usage.hardBytes)}
              />
            </>
          ) : (
            <p role="status">{unavailable}</p>
          )}
          <a className="ui-link" href={adminHref(locale, "vault")}>
            {phrase(locale, "Open Vault", "فتح الخزنة", "Kasayı aç")}
          </a>
        </section>
        <section className="admin-card">
          <h2>
            {phrase(
              locale,
              "Recent unread inquiries",
              "آخر الاستفسارات غير المقروءة",
              "Son okunmamış mesajlar",
            )}
          </h2>
          {messages?.length ? (
            <ul>
              {messages.slice(0, 3).map(({ id, subject }) => (
                <li key={id}>
                  <a
                    className="ui-link"
                    href={`${adminHref(locale, "contact")}?status=new&id=${id}`}
                  >
                    <bdi>{subject}</bdi>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status">
              {messages
                ? phrase(
                    locale,
                    "No unread inquiries",
                    "لا توجد استفسارات غير مقروءة",
                    "Okunmamış mesaj yok",
                  )
                : unavailable}
            </p>
          )}
          <a
            className="ui-link"
            href={`${adminHref(locale, "contact")}?status=new`}
          >
            {phrase(
              locale,
              "Open unread inbox",
              "فتح الاستفسارات غير المقروءة",
              "Okunmamış mesajları aç",
            )}
          </a>
        </section>
        <section className="admin-card">
          <h2>
            {phrase(
              locale,
              "Recent GitHub fetches",
              "آخر عمليات الجلب من GitHub",
              "Son GitHub alımları",
            )}
          </h2>
          {repositories?.length ? (
            <ul>
              {repositories.slice(0, 3).map(({ name, status, decision }) => (
                <li key={name}>
                  <bdi>{name}</bdi> · {syncStatus[status] ?? unavailable}
                  {decision === "pending" && (
                    <>
                      {" "}
                      ·{" "}
                      {phrase(
                        locale,
                        "Awaiting review",
                        "بانتظار المراجعة",
                        "İnceleme bekliyor",
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p role="status">
              {repositories
                ? phrase(
                    locale,
                    "No repository fetches yet",
                    "لم تُجلب مستودعات بعد",
                    "Henüz depo alınmadı",
                  )
                : unavailable}
            </p>
          )}
          <a className="ui-link" href={adminHref(locale, "github")}>
            {phrase(
              locale,
              "Open GitHub review",
              "فتح مراجعة GitHub",
              "GitHub incelemesini aç",
            )}
          </a>
        </section>
      </div>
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

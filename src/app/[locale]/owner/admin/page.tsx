import { AdminActivity } from "../../../../components/admin/activity";
import { AdminIcon } from "../../../../components/admin/admin-icon";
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
  const budgetRatio =
    usage && usage.hardBytes > 0 ? usage.budgetBytes / usage.hardBytes : null;
  const percentage = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  });

  return (
    <div className="b3-overview">
      <header className="admin-heading b3-hero">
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
            className="ui-button b3-primary"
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
      <dl className="admin-metrics b3-stats">
        {metrics.slice(0, 6).map((metric) => (
          <div
            className="admin-card b3-surface"
            key={metric[0]}
            data-accent={
              ["pendingReview", "ready"].includes(metric[0]) ? "gold" : "cyan"
            }
          >
            <dt>{rowLabel(locale, metric)}</dt>
            <dd>
              <span>
                {counts.success
                  ? format.format(counts.data[metric[0]])
                  : unavailable}
              </span>
              <span className="b3-icon">
                <AdminIcon name={metric[0]} />
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <section className="admin-card b3-surface b3-content">
        <h2>
          {phrase(
            locale,
            "Professional content",
            "المحتوى المهني",
            "Mesleki içerik",
          )}
        </h2>
        <dl>
          {metrics.slice(6).map((metric) => (
            <div key={metric[0]}>
              <dt>
                <span className="b3-icon">
                  <AdminIcon name={metric[0]} />
                </span>
                {rowLabel(locale, metric)}
              </dt>
              <dd>
                {counts.success
                  ? format.format(counts.data[metric[0]])
                  : unavailable}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="b3-services">
        <section className="admin-card">
          <h2>
            <span className="b3-icon">
              <AdminIcon name="vault" />
            </span>
            {phrase(
              locale,
              "Storage budget",
              "ميزانية التخزين",
              "Depolama bütçesi",
            )}
          </h2>
          {usage && budgetRatio !== null ? (
            <>
              <p className="b3-storage-value">
                <bdi>
                  {formatBytes(locale, usage.budgetBytes)} /{" "}
                  {formatBytes(locale, usage.hardBytes)}
                </bdi>
                <strong>{percentage.format(budgetRatio)}</strong>
              </p>
              <meter
                aria-label={phrase(
                  locale,
                  "Used storage",
                  "التخزين المستخدم",
                  "Kullanılan depolama",
                )}
                min={0}
                max={usage.hardBytes}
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
            <span className="b3-icon">
              <AdminIcon name="contact" />
            </span>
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
            <span className="b3-icon">
              <AdminIcon name="github" />
            </span>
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
                  <bdi>{name}</bdi>{" "}
                  <span className="b3-status" data-state={status}>
                    {syncStatus[status] ?? unavailable}
                  </span>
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
      <section className="admin-card b3-surface b3-activity">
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
          timeline
        />
      </section>
    </div>
  );
}

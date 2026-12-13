import { auditRecordLabel } from "../../../../../components/admin/audit-event-label";
import { AuditEvents } from "../../../../../components/admin/audit-events";
import { AdminIcon } from "../../../../../components/admin/admin-icon";
import { auditFilters, auditPage } from "../../../../../lib/admin/audit";
import { adminRead } from "../../../../../lib/admin/data";
import { adminHref, phrase } from "../../../../../lib/admin/labels";
import {
  ownerLocale,
  type OwnerPageProps,
} from "../../../../../lib/owner/pages";
import "./audit-workspace.css";

export default async function ActivityPage({
  params,
  searchParams,
}: Pick<OwnerPageProps, "params"> & {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const input = await searchParams;
  const view = input.view === "timeline" ? "timeline" : "table";
  const filters = auditFilters((key) => input[key]);
  const {
    p_query: query,
    p_entity: entity,
    p_from: from,
    p_through: through,
  } = filters;
  const reversed = Boolean(from && through && from > through);
  const result = reversed
    ? null
    : await client.rpc("admin_audit_page", filters);
  const state = auditPage.safeParse(result?.data).data;
  const root = adminHref(locale, "activity");
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const number = new Intl.NumberFormat(locale);
  const pageSearch = (next: number, overrides: Record<string, string> = {}) => {
    const search = new URLSearchParams({
      q: query,
      entity,
      page: String(next),
    });
    if (from) search.set("from", from);
    if (through) search.set("through", through);
    for (const [key, value] of Object.entries(overrides))
      search.set(key, value);
    return "?" + search.toString();
  };
  const entities = [
    ...new Set([...(state?.entities ?? []), ...(entity ? [entity] : [])]),
  ].sort((left, right) =>
    auditRecordLabel(locale, left).localeCompare(
      auditRecordLabel(locale, right),
      locale,
    ),
  );
  const pageCount = state ? Math.max(1, Math.ceil(state.total / 20)) : 1;
  const pages = state
    ? [...new Set([1, state.page - 1, state.page, state.page + 1, pageCount])]
        .filter((page) => page >= 1 && page <= pageCount)
        .sort((a, b) => a - b)
    : [];
  const today = new Date().toISOString().slice(0, 10);
  const ranges = [
    [0, t("Today", "اليوم", "Bugün")],
    [6, t("Last 7 days", "آخر 7 أيام", "Son 7 gün")],
    [29, t("Last 30 days", "آخر 30 يومًا", "Son 30 gün")],
  ] as const;
  const fields = [
    [t("Search", "البحث", "Arama"), query],
    [
      t("Record type", "نوع السجل", "Kayıt türü"),
      entity ? auditRecordLabel(locale, entity) : "",
    ],
    [t("From (UTC)", "من (UTC)", "Başlangıç (UTC)"), from],
    [t("Through (UTC)", "حتى (UTC)", "Bitiş (UTC)"), through],
  ] as const;
  const activeFields = fields.filter(([, value]) => value);
  const navigation = (page: number) => root + pageSearch(page, { view });
  return (
    <div className="audit-center">
      <header className="admin-heading b3-hero">
        <div>
          <h1>{t("Activity Log", "سجل النشاط", "Etkinlik Günlüğü")}</h1>
          <p>
            {t(
              "Review recorded actions and inspect event details.",
              "راجع الإجراءات المسجّلة وتفاصيل الأحداث.",
              "Kaydedilen işlemleri ve etkinlik ayrıntılarını inceleyin.",
            )}
          </p>
        </div>
        {state && state.events.length > 0 && (
          <div className="admin-audit-actions">
            {["CSV", "JSON"].map((format) => (
              <a
                key={format}
                className="ui-button ui-button--outline"
                href={
                  "/api/owner/audit" +
                  pageSearch(
                    state.page,
                    format === "CSV" ? { format: "csv" } : {},
                  )
                }
              >
                <AdminIcon name="content" />
                {t("Export page", "تصدير الصفحة", "Sayfayı dışa aktar")}{" "}
                <bdi>{format}</bdi>
              </a>
            ))}
          </div>
        )}
      </header>
      {state && (
        <dl className="audit-summary">
          {[
            [
              t("Matching events", "الأحداث المطابقة", "Eşleşen etkinlikler"),
              state.total,
              "activity",
            ],
            [
              t(
                "Events on this page",
                "أحداث هذه الصفحة",
                "Bu sayfadaki etkinlikler",
              ),
              state.events.length,
              "content",
            ],
            [
              t(
                "Record types on this page",
                "أنواع السجلات في الصفحة",
                "Bu sayfadaki kayıt türleri",
              ),
              new Set(state.events.map((event) => event.entity_type)).size,
              "overview",
            ],
          ].map(([label, value, icon]) => (
            <div className="admin-card b3-surface" key={label}>
              <dt>
                <AdminIcon name={String(icon)} />
                {label}
              </dt>
              <dd>{number.format(Number(value))}</dd>
            </div>
          ))}
        </dl>
      )}
      <section className="admin-card b3-surface">
        <form
          action={root}
          method="get"
          className="admin-form admin-audit-filters"
        >
          <input type="hidden" name="view" value={view} />
          <label>
            {t(
              "Search action, actor or ID",
              "ابحث بالإجراء أو الفاعل أو المعرّف",
              "İşlem, kullanıcı veya kimlik ara",
            )}
            <input
              type="search"
              name="q"
              maxLength={120}
              defaultValue={query}
            />
          </label>
          <label>
            {t("Record type", "نوع السجل", "Kayıt türü")}
            <select name="entity" defaultValue={entity}>
              <option value="">
                {t("All types", "كل الأنواع", "Tüm türler")}
              </option>
              {entities.map((type) => (
                <option key={type} value={type}>
                  {auditRecordLabel(locale, type)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("From (UTC)", "من (UTC)", "Başlangıç (UTC)")}
            <input
              type="date"
              name="from"
              min="0001-01-01"
              defaultValue={from}
            />
          </label>
          <label>
            {t("Through (UTC)", "حتى (UTC)", "Bitiş (UTC)")}
            <input
              type="date"
              name="through"
              min="0001-01-01"
              defaultValue={through}
            />
          </label>
          <div className="admin-audit-actions">
            <button className="ui-button" type="submit">
              {t("Apply filters", "تطبيق عوامل التصفية", "Filtreleri uygula")}
            </button>
            <a
              className="ui-button ui-button--outline"
              href={root + (view === "timeline" ? "?view=timeline" : "")}
            >
              {t("Reset filters", "إعادة ضبط التصفية", "Filtreleri sıfırla")}
            </a>
          </div>
        </form>
        <nav
          className="admin-audit-actions audit-ranges"
          aria-label={t(
            "Quick ranges in UTC",
            "فترات سريعة بالتوقيت العالمي",
            "UTC hızlı aralıkları",
          )}
        >
          {ranges.map(([days, label]) => {
            const start = new Date(Date.parse(today) - days * 86_400_000)
              .toISOString()
              .slice(0, 10);
            return (
              <a
                className="ui-button ui-button--outline"
                key={days}
                href={
                  root + pageSearch(1, { view, from: start, through: today })
                }
                aria-current={
                  from === start && through === today ? "true" : undefined
                }
              >
                {label}
              </a>
            );
          })}
        </nav>
        {activeFields.length > 0 && (
          <ul
            className="audit-active"
            aria-label={t(
              "Active filters",
              "عوامل التصفية النشطة",
              "Etkin filtreler",
            )}
          >
            {activeFields.map(([label, value]) => (
              <li key={label}>
                {label} · <bdi>{value}</bdi>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="admin-card b3-surface audit-results">
        <div className="admin-heading">
          <h2>
            {t("Recorded events", "الأحداث المسجّلة", "Kaydedilen etkinlikler")}
          </h2>
          <nav
            className="admin-audit-actions"
            aria-label={t("Activity view", "عرض النشاط", "Etkinlik görünümü")}
          >
            <a
              className="ui-button ui-button--outline"
              aria-current={view === "table" ? "page" : undefined}
              href={root + pageSearch(state?.page ?? 1, { view: "table" })}
            >
              <AdminIcon name="overview" />
              {t("Table", "جدول", "Tablo")}
            </a>
            <a
              className="ui-button ui-button--outline"
              aria-current={view === "timeline" ? "page" : undefined}
              href={root + pageSearch(state?.page ?? 1, { view: "timeline" })}
            >
              <AdminIcon name="activity" />
              {t("Timeline", "الخط الزمني", "Zaman çizelgesi")}
            </a>
          </nav>
        </div>
        {reversed ? (
          <p role="alert">
            {t(
              "The end date must be on or after the start date.",
              "يجب أن يكون تاريخ النهاية في تاريخ البداية أو بعده.",
              "Bitiş tarihi başlangıç tarihinden önce olamaz.",
            )}
          </p>
        ) : !state ? (
          <p role="status">
            {t(
              "Activity is unavailable.",
              "يتعذر تحميل النشاط.",
              "Etkinlik yüklenemedi.",
            )}
          </p>
        ) : state.events.length === 0 ? (
          <p role="status">
            {activeFields.length
              ? t(
                  "No events match these filters.",
                  "لا توجد أحداث تطابق هذه التصفية.",
                  "Bu filtrelerle eşleşen etkinlik yok.",
                )
              : t(
                  "No events have been recorded.",
                  "لم تُسجّل أحداث بعد.",
                  "Henüz etkinlik kaydedilmedi.",
                )}
          </p>
        ) : (
          <AuditEvents
            locale={locale}
            events={state.events}
            timeline={view === "timeline"}
          />
        )}
        {state && state.total > 20 && (
          <nav
            className="admin-audit-actions"
            aria-label={t(
              "Activity pages",
              "صفحات النشاط",
              "Etkinlik sayfaları",
            )}
          >
            {state.page > 1 && (
              <a
                className="ui-button ui-button--outline"
                href={navigation(state.page - 1)}
              >
                {t("Previous", "السابق", "Önceki")}
              </a>
            )}
            {pages.map((page, index) => (
              <span key={page} className="audit-page-number">
                {index > 0 && page - pages[index - 1] > 1 && (
                  <span aria-hidden="true">…</span>
                )}
                <a
                  className="ui-button ui-button--outline"
                  href={navigation(page)}
                  aria-current={page === state.page ? "page" : undefined}
                >
                  {number.format(page)}
                </a>
              </span>
            ))}
            {state.page * 20 < state.total && (
              <a
                className="ui-button ui-button--outline"
                href={navigation(state.page + 1)}
              >
                {t("Next", "التالي", "Sonraki")}
              </a>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}

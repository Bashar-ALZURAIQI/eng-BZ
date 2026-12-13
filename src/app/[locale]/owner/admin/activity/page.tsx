import { z } from "zod";
import { AdminActivity } from "../../../../../components/admin/activity";
import { adminActivitySchema, adminRead } from "../../../../../lib/admin/data";
import { adminHref, phrase } from "../../../../../lib/admin/labels";
import {
  ownerLocale,
  type OwnerPageProps,
} from "../../../../../lib/owner/pages";
import "./audit-workspace.css";

const auditPage = z.object({
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  events: adminActivitySchema,
  entities: z.array(z.string()),
});

const date = z.iso.date().refine((value) => value >= "0001-01-01");

export default async function ActivityPage({
  params,
  searchParams,
}: Pick<OwnerPageProps, "params"> & {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const input = await searchParams;
  const value = (key: string, limit: number) => {
    const field = input[key];
    return typeof field === "string" ? field.trim().slice(0, limit) : "";
  };
  const query = value("q", 120);
  const entity = value("entity", 80);
  const from = date.safeParse(value("from", 10)).data;
  const through = date.safeParse(value("through", 10)).data;
  const page = Math.max(1, Number(value("page", 8)) || 1);
  const reversed = Boolean(from && through && from > through);
  const result = reversed
    ? null
    : await client.rpc("admin_audit_page", {
        p_query: query,
        p_entity: entity,
        p_from: from,
        p_through: through,
        p_page: /^[0-9]{1,8}$/.test(value("page", 8)) ? page : 1,
      });
  const state = auditPage.safeParse(result?.data).data;
  const root = adminHref(locale, "activity");
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const number = new Intl.NumberFormat(locale);
  const pageLink = (next: number) => {
    const search = new URLSearchParams({
      q: query,
      entity,
      page: String(next),
    });
    if (from) search.set("from", from);
    if (through) search.set("through", through);
    return root + "?" + search.toString();
  };
  const entities = [
    ...new Set([...(state?.entities ?? []), ...(entity ? [entity] : [])]),
  ];
  return (
    <>
      <header className="admin-heading">
        <h1>{t("Activity", "النشاط", "Etkinlik")}</h1>
      </header>
      <section className="admin-card">
        <form
          action={root}
          method="get"
          className="admin-form admin-audit-filters"
        >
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
                  {type}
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
            <a className="ui-button" href={root}>
              {t("Clear", "مسح", "Temizle")}
            </a>
          </div>
        </form>
        {reversed ? (
          <p role="alert">
            {t(
              "The end date must be on or after the start date.",
              "يجب أن يكون تاريخ النهاية في تاريخ البداية أو بعده.",
              "Bitiş tarihi başlangıç tarihinden önce olamaz.",
            )}
          </p>
        ) : (
          <AdminActivity locale={locale} events={state?.events ?? null} />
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
              <a className="ui-button" href={pageLink(state.page - 1)}>
                {t("Previous", "السابق", "Önceki")}
              </a>
            )}
            <span>
              {number.format(state.page)} /{" "}
              {number.format(Math.ceil(state.total / 20))}
            </span>
            {state.page * 20 < state.total && (
              <a className="ui-button" href={pageLink(state.page + 1)}>
                {t("Next", "التالي", "Sonraki")}
              </a>
            )}
          </nav>
        )}
      </section>
    </>
  );
}

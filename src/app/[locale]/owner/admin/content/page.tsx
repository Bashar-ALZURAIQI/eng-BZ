import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import { AdminIcon } from "../../../../../components/admin/admin-icon";
import { ContentCreateDialog } from "../../../../../components/admin/content-create-dialog";
import "./studio.css";
import { AdminForm } from "../../../../../components/admin/form";
import { EditorialSlug } from "../../../../../components/admin/editorial-slug";
import { createEditorial } from "../../../../../lib/admin/actions";
import { adminMetricsSchema, adminRead } from "../../../../../lib/admin/data";
import {
  adminRecordList,
  editorialKinds,
  visibilityLabels,
} from "../../../../../lib/admin/editorial";
import { adminHref, phrase, rowLabel } from "../../../../../lib/admin/labels";
import {
  ownerLocale,
  type OwnerPageProps,
} from "../../../../../lib/owner/pages";

const statuses = [
  ["draft", "Draft", "مسودة", "Taslak"],
  ["published", "Published", "منشور", "Yayında"],
  ["archived", "Archived", "مؤرشف", "Arşiv"],
] as const;

type ContentProps = Omit<OwnerPageProps, "searchParams"> & {
  searchParams: Promise<{
    q?: string;
    kind?: string;
    status?: string;
    sort?: string;
    page?: string;
    create?: string;
    view?: string;
  }>;
};

export default async function ContentPage(props: ContentProps) {
  const locale = await ownerLocale(props.params);
  return (
    <Suspense
      fallback={
        <p className="studio-state" role="status">
          {phrase(
            locale,
            "Loading records…",
            "جارٍ تحميل السجلات…",
            "Kayıtlar yükleniyor…",
          )}
        </p>
      }
    >
      <ContentList {...props} />
    </Suspense>
  );
}

async function ContentList({ params, searchParams }: ContentProps) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const query = await searchParams;
  const pick = (key: string | undefined, list: readonly string[]) =>
    typeof key === "string" && list.includes(key) ? key : "";
  const kind = pick(
    query.kind,
    editorialKinds.map(([key]) => key),
  );
  const status = pick(
    query.status,
    statuses.map(([key]) => key),
  );
  const sort = pick(query.sort, ["order", "title"]);
  const q = typeof query.q === "string" ? query.q.slice(0, 120) : "";
  const view = query.view === "cards" ? "cards" : "table";
  const page =
    typeof query.page === "string" && /^\d{1,3}$/.test(query.page)
      ? Math.min(501, Math.max(1, Number(query.page)))
      : 1;
  const [list, overview] = await Promise.all([
    client.rpc("admin_records", {
      p_locale: locale,
      p_query: q,
      p_kind: kind,
      p_status: status,
      p_sort: sort,
      p_offset: (page - 1) * 20,
    }),
    client.rpc("admin_overview"),
  ]);
  const content = adminRecordList.safeParse(list.data);
  const readiness = adminMetricsSchema.safeParse(overview.data);
  const root = adminHref(locale, "content");
  const link = (overrides: Record<string, string> = {}) =>
    `${root}?${new URLSearchParams({ q, kind, status, sort, view, ...overrides })}`;
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const any = t("All", "الكل", "Tümü");
  const draftId = randomUUID();
  const format = new Intl.NumberFormat(locale);
  const filtered = Boolean(q || kind || status);
  const records = content.data?.records ?? [];
  const edit = t("Edit record", "تحرير السجل", "Kaydı düzenle");
  const create = t("Create a record", "إنشاء سجل", "Kayıt oluştur");
  const icons = {
    profile: "portrait",
    education: "credentials",
    experience: "portfolio",
    leadership: "overview",
    volunteering: "contact",
    project: "projects",
    skill: "settings",
    language: "translations",
    research: "research",
    publication: "published",
    article: "content",
    credential: "credentials",
    achievement: "ready",
    conference: "contact",
    journey: "activity",
    gallery: "portrait",
  };
  const kindLabel = (key: string) =>
    rowLabel(
      locale,
      editorialKinds.find(([value]) => value === key)!,
    );
  const badges = (row: (typeof records)[number]) => ({
    status: (
      <span
        className="studio-badge"
        data-tone={
          row.status === "published"
            ? "success"
            : row.status === "draft"
              ? "gold"
              : "muted"
        }
      >
        <AdminIcon
          name={
            row.status === "published"
              ? "published"
              : row.status === "draft"
                ? "drafts"
                : "vault"
          }
        />
        {rowLabel(
          locale,
          statuses.find(([key]) => key === row.status)!,
        )}
      </span>
    ),
    visibility: (
      <span className="studio-badge" data-tone="info">
        <AdminIcon
          name={row.visibility.startsWith("public") ? "seo" : "security"}
        />
        {rowLabel(
          locale,
          visibilityLabels.find(([key]) => key === row.visibility)!,
        )}
      </span>
    ),
  });
  return (
    <div className="editorial-studio">
      <header className="b3-hero">
        <div>
          <h1>{t("Content", "المحتوى", "İçerik")}</h1>
          <p>
            {t(
              "Find, organize and edit your site records.",
              "ابحث عن سجلات موقعك ونظّمها وحرّرها.",
              "Site kayıtlarınızı bulun, düzenleyin ve yönetin.",
            )}
          </p>
        </div>
        <div className="studio-actions">
          <a
            className="ui-button ui-button--outline"
            href={adminHref(locale, "content/organizations")}
          >
            <AdminIcon name="portfolio" />{" "}
            {t("Organizations", "المؤسسات", "Kuruluşlar")}
          </a>
          <ContentCreateDialog
            title={create}
            description={t(
              "Choose a record type and an identifier for the new private draft.",
              "اختر نوع السجل ومعرّف المسودة الخاصة الجديدة.",
              "Yeni özel taslak için kayıt türü ve tanımlayıcı seçin.",
            )}
            close={t("Close", "إغلاق", "Kapat")}
            initialOpen={query.create === "1"}
          >
            <AdminForm
              action={createEditorial.bind(null, locale)}
              locale={locale}
              submit={phrase(
                locale,
                "Create draft",
                "إنشاء مسودة",
                "Taslak oluştur",
              )}
            >
              <input type="hidden" name="id" value={draftId} />
              <div className="admin-field-grid">
                <label>
                  {phrase(locale, "Record type", "نوع السجل", "Kayıt türü")}
                  <select name="kind" defaultValue={kind || "project"} required>
                    {editorialKinds.map((option) => (
                      <option key={option[0]} value={option[0]}>
                        {rowLabel(locale, option)}
                      </option>
                    ))}
                  </select>
                </label>
                <EditorialSlug locale={locale} draftId={draftId} />
              </div>
            </AdminForm>
          </ContentCreateDialog>
        </div>
      </header>
      {content.success && (
        <dl className="studio-metrics">
          {[
            [
              "content",
              t("Matching records", "السجلات المطابقة", "Eşleşen kayıtlar"),
              content.data.total,
            ],
            [
              "published",
              t(
                "Published on this page",
                "المنشور في هذه الصفحة",
                "Bu sayfada yayında",
              ),
              records.filter((row) => row.status === "published").length,
            ],
            [
              "drafts",
              t(
                "Drafts on this page",
                "المسودات في هذه الصفحة",
                "Bu sayfadaki taslaklar",
              ),
              records.filter((row) => row.status === "draft").length,
            ],
            ...(readiness.success
              ? [
                  [
                    "translations",
                    t(
                      "Need translation · site-wide",
                      "تحتاج إلى ترجمة · على مستوى الموقع",
                      "Çeviri bekliyor · site genelinde",
                    ),
                    readiness.data.translations,
                  ],
                  [
                    "pendingReview",
                    t(
                      "Need review · site-wide",
                      "تحتاج إلى مراجعة · على مستوى الموقع",
                      "İnceleme bekliyor · site genelinde",
                    ),
                    readiness.data.pendingReview,
                  ],
                ]
              : []),
          ].map(([icon, label, value]) => (
            <div key={label}>
              <AdminIcon name={String(icon)} />
              <dt>{label}</dt>
              <dd>{format.format(Number(value))}</dd>
            </div>
          ))}
        </dl>
      )}
      <section
        className="studio-panel"
        aria-label={t("Filter records", "تصفية السجلات", "Kayıtları filtrele")}
      >
        <nav
          className="studio-categories"
          aria-label={t(
            "Content categories",
            "فئات المحتوى",
            "İçerik kategorileri",
          )}
        >
          <a
            href={link({ kind: "" })}
            aria-current={!kind ? "true" : undefined}
          >
            {any}
          </a>
          {editorialKinds.map(([key]) => (
            <a
              key={key}
              href={link({ kind: key })}
              aria-current={kind === key ? "true" : undefined}
            >
              <AdminIcon name={icons[key]} /> {kindLabel(key)}
            </a>
          ))}
        </nav>
        <form method="get" className="studio-filters">
          <input type="hidden" name="view" value={view} />
          <label>
            {phrase(locale, "Search records", "البحث في السجلات", "Kayıt ara")}
            <input type="search" name="q" defaultValue={q} maxLength={120} />
          </label>
          <label>
            {phrase(locale, "Type", "النوع", "Tür")}
            <select name="kind" defaultValue={kind}>
              <option value="">{any}</option>
              {editorialKinds.map((option) => (
                <option key={option[0]} value={option[0]}>
                  {rowLabel(locale, option)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {phrase(locale, "State", "الحالة", "Durum")}
            <select name="status" defaultValue={status}>
              <option value="">{any}</option>
              {statuses.map((option) => (
                <option key={option[0]} value={option[0]}>
                  {rowLabel(locale, option)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {phrase(locale, "Sort by", "الفرز حسب", "Sıralama")}
            <select name="sort" defaultValue={sort}>
              <option value="">
                {phrase(locale, "Recent edits", "آخر تعديل", "Son değişiklik")}
              </option>
              <option value="order">
                {phrase(
                  locale,
                  "Display order",
                  "ترتيب العرض",
                  "Görüntüleme sırası",
                )}
              </option>
              <option value="title">
                {phrase(locale, "Title", "العنوان", "Başlık")}
              </option>
            </select>
          </label>
          <div className="studio-actions">
            <button className="ui-button b3-primary">
              {t("Apply", "تطبيق", "Uygula")}
            </button>
            {(filtered || sort) && (
              <a className="ui-link" href={`${root}?view=${view}`}>
                {t("Reset", "إعادة ضبط", "Sıfırla")}
              </a>
            )}
          </div>
        </form>
      </section>
      <nav
        className="studio-switch"
        aria-label={t("Record layout", "طريقة عرض السجلات", "Kayıt görünümü")}
      >
        {(["table", "cards"] as const).map((mode) => (
          <a
            key={mode}
            aria-current={mode === view ? "true" : undefined}
            href={link({ page: String(page), view: mode })}
          >
            <AdminIcon name={mode === "table" ? "content" : "overview"} />
            {mode === "table"
              ? t("Table", "جدول", "Tablo")
              : t("Cards", "بطاقات", "Kartlar")}
          </a>
        ))}
      </nav>
      {!content.success ? (
        <p className="studio-state" role="status">
          {t(
            "Content is temporarily unavailable.",
            "يتعذر تحميل المحتوى مؤقتًا.",
            "İçerik geçici olarak kullanılamıyor.",
          )}{" "}
          <a className="ui-link" href={link({ page: String(page) })}>
            {t("Try again", "حاول مجددًا", "Tekrar deneyin")}
          </a>
        </p>
      ) : !records.length ? (
        <section className="studio-state">
          <AdminIcon name={filtered ? "seo" : "content"} />
          <h2>
            {filtered || page > 1
              ? t(
                  "No matching records.",
                  "لا توجد سجلات مطابقة.",
                  "Eşleşen kayıt yok.",
                )
              : t("No records yet.", "لا توجد سجلات بعد.", "Henüz kayıt yok.")}
          </h2>
          <a
            className="ui-link"
            href={
              filtered || page > 1
                ? `${root}?view=${view}`
                : link({ create: "1" })
            }
          >
            {filtered || page > 1
              ? t("Reset filters", "إعادة ضبط الفلاتر", "Filtreleri sıfırla")
              : create}
          </a>
        </section>
      ) : view === "cards" ? (
        <ul className="studio-grid">
          {records.map((row) => {
            const { status, visibility } = badges(row);
            return (
              <li className="studio-panel studio-card" key={row.id}>
                <div className="studio-kind">
                  <AdminIcon name={icons[row.kind]} /> {kindLabel(row.kind)}
                </div>
                <h2>
                  <a className="ui-link" href={`${root}/${row.id}`}>
                    <bdi>{row.title || row.slug}</bdi>
                  </a>
                </h2>
                <div className="studio-actions">
                  {status}
                  {visibility}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div
          className="studio-panel studio-table admin-table"
          tabIndex={0}
          role="region"
          aria-label={t("Content records", "سجلات المحتوى", "İçerik kayıtları")}
        >
          <table>
            <thead>
              <tr>
                <th scope="col">{t("Record", "السجل", "Kayıt")}</th>
                <th scope="col">{t("Type", "النوع", "Tür")}</th>
                <th scope="col">{t("Publication", "النشر", "Yayın")}</th>
                <th scope="col">{t("Visibility", "الرؤية", "Görünürlük")}</th>
                <th scope="col">{t("Actions", "الإجراءات", "İşlemler")}</th>
              </tr>
            </thead>
            <tbody>
              {records.map((row) => {
                const { status, visibility } = badges(row);
                return (
                  <tr key={row.id}>
                    <th scope="row">
                      <a className="ui-link" href={`${root}/${row.id}`}>
                        <bdi>{row.title || row.slug}</bdi>
                      </a>
                    </th>
                    <td>
                      <span className="studio-kind">
                        <AdminIcon name={icons[row.kind]} />{" "}
                        {kindLabel(row.kind)}
                      </span>
                    </td>
                    <td>{status}</td>
                    <td>{visibility}</td>
                    <td>
                      <a
                        className="ui-link"
                        href={`${root}/${row.id}`}
                        aria-label={`${edit} · ${row.title || row.slug}`}
                      >
                        {edit}
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {content.success && (content.data.total > 20 || page > 1) && (
        <nav
          className="studio-switch"
          aria-label={t("Pages", "الصفحات", "Sayfalar")}
        >
          {page > 1 && (
            <a href={link({ page: String(page - 1) })}>
              {t("Previous", "السابق", "Önceki")}
            </a>
          )}
          <bdi>
            {format.format(page)} /{" "}
            {format.format(Math.max(1, Math.ceil(content.data.total / 20)))}
          </bdi>
          {page < 501 && page * 20 < content.data.total && (
            <a href={link({ page: String(page + 1) })}>
              {t("Next", "التالي", "Sonraki")}
            </a>
          )}
        </nav>
      )}
    </div>
  );
}

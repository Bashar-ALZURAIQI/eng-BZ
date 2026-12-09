import { randomUUID } from "node:crypto";
import { AdminForm } from "../../../../../components/admin/form";
import { createEditorial } from "../../../../../lib/admin/actions";
import { adminRead } from "../../../../../lib/admin/data";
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

export default async function ContentList({
  params,
  searchParams,
}: Omit<OwnerPageProps, "searchParams"> & {
  searchParams: Promise<{
    q?: string;
    kind?: string;
    status?: string;
    sort?: string;
    page?: string;
    create?: string;
  }>;
}) {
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
  const page =
    typeof query.page === "string" && /^\d{1,3}$/.test(query.page)
      ? Math.min(501, Math.max(1, Number(query.page)))
      : 1;
  const content = adminRecordList.safeParse(
    (
      await client.rpc("admin_records", {
        p_locale: locale,
        p_query: q,
        p_kind: kind,
        p_status: status,
        p_sort: sort,
        p_offset: (page - 1) * 20,
      })
    ).data,
  );
  const root = adminHref(locale, "content");
  const pageLink = (index: number) =>
    `${root}?${new URLSearchParams({ q, kind, status, sort, page: String(index) })}`;
  const any = phrase(locale, "All", "الكل", "Tümü");
  return (
    <>
      <header className="admin-heading">
        <h1>{phrase(locale, "Content", "المحتوى", "İçerik")}</h1>
        <a
          className="ui-link"
          href={adminHref(locale, "content/organizations")}
        >
          {phrase(locale, "Organizations", "المؤسسات", "Kuruluşlar")}
        </a>
      </header>
      <details
        className="admin-card"
        open={query.create === "1" ? true : undefined}
      >
        <summary>
          {phrase(locale, "Create a record", "إنشاء سجل", "Kayıt oluştur")}
        </summary>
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
          <input type="hidden" name="id" value={randomUUID()} />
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
            <label>
              {phrase(
                locale,
                "URL identifier",
                "معرّف الرابط",
                "URL tanımlayıcısı",
              )}
              <input
                name="slug"
                required
                dir="ltr"
                maxLength={100}
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              />
            </label>
          </div>
        </AdminForm>
      </details>
      <form method="get" className="admin-card admin-field-grid">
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
        <button className="ui-button ui-button--outline">
          {phrase(locale, "Apply", "تطبيق", "Uygula")}
        </button>
      </form>
      {!content.success ? (
        <p role="status">
          {phrase(
            locale,
            "Content is temporarily unavailable.",
            "يتعذر تحميل المحتوى مؤقتًا.",
            "İçerik geçici olarak kullanılamıyor.",
          )}
        </p>
      ) : content.data.records.length === 0 ? (
        <p className="admin-card">
          {phrase(
            locale,
            "No matching records.",
            "لا توجد سجلات مطابقة.",
            "Eşleşen kayıt yok.",
          )}
        </p>
      ) : (
        <div
          className="admin-card admin-table"
          tabIndex={0}
          role="region"
          aria-label={phrase(
            locale,
            "Content records",
            "سجلات المحتوى",
            "İçerik kayıtları",
          )}
        >
          <table>
            <thead>
              <tr>
                <th scope="col">
                  {phrase(locale, "Record", "السجل", "Kayıt")}
                </th>
                <th scope="col">
                  {phrase(locale, "State", "الحالة", "Durum")}
                </th>
                <th scope="col">
                  {phrase(locale, "Visibility", "الرؤية", "Görünürlük")}
                </th>
              </tr>
            </thead>
            <tbody>
              {content.data.records.map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    <a className="ui-link" href={`${root}/${row.id}`}>
                      <bdi>{row.title || row.slug}</bdi>
                    </a>
                    <small>
                      {rowLabel(
                        locale,
                        editorialKinds.find(([key]) => key === row.kind)!,
                      )}
                    </small>
                  </th>
                  <td>
                    {rowLabel(
                      locale,
                      statuses.find(([key]) => key === row.status)!,
                    )}
                  </td>
                  <td>
                    {rowLabel(
                      locale,
                      visibilityLabels.find(([key]) => key === row.visibility)!,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <nav
            className="admin-inline"
            aria-label={phrase(locale, "Pages", "الصفحات", "Sayfalar")}
          >
            {page > 1 && (
              <a className="ui-link" href={pageLink(page - 1)}>
                {phrase(locale, "Previous", "السابق", "Önceki")}
              </a>
            )}
            <span>
              {page} / {Math.max(1, Math.ceil(content.data.total / 20))}
            </span>
            {page * 20 < content.data.total && (
              <a className="ui-link" href={pageLink(page + 1)}>
                {phrase(locale, "Next", "التالي", "Sonraki")}
              </a>
            )}
          </nav>
        </div>
      )}
    </>
  );
}

import { z } from "zod";
import { adminRead } from "../../../../../../lib/admin/data";
import {
  adminRecordList,
  adminRecordSchema,
  editorialKinds,
} from "../../../../../../lib/admin/editorial";
import {
  adminHref,
  phrase,
  rowLabel,
} from "../../../../../../lib/admin/labels";
import { ownerLocale } from "../../../../../../lib/owner/pages";

export default async function PortfolioInventory({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ kind?: string; record?: string; page?: string }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const input = await searchParams;
  const selected =
    editorialKinds.find(([kind]) => kind === input.kind) ?? editorialKinds[0];
  const id = z.uuid().safeParse(input.record);
  const page =
    typeof input.page === "string" && /^\d{1,3}$/.test(input.page)
      ? Math.max(1, Number(input.page))
      : 1;
  const [listResult, recordResult] = await Promise.all([
    client.rpc("admin_records", {
      p_locale: locale,
      p_query: "",
      p_kind: selected[0],
      p_status: "",
      p_sort: "order",
      p_offset: (page - 1) * 20,
    }),
    id.success ? client.rpc("admin_record", { p_id: id.data }) : null,
  ]);
  const list = adminRecordList.safeParse(listResult.data);
  const record = adminRecordSchema.safeParse(recordResult?.data);
  const root = adminHref(locale, "portfolio/inventory");
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  return (
    <>
      <header className="admin-heading">
        <h1>{t("Content readiness", "جاهزية المحتوى", "İçerik hazırlığı")}</h1>
      </header>
      <section className="admin-card">
        <form method="get" className="admin-form">
          <label>
            {t("Record type", "نوع السجل", "Kayıt türü")}
            <select name="kind" defaultValue={selected[0]}>
              {editorialKinds.map((entry) => (
                <option key={entry[0]} value={entry[0]}>
                  {rowLabel(locale, entry)}
                </option>
              ))}
            </select>
          </label>
          <button className="ui-button" type="submit">
            {t("Check readiness", "فحص الجاهزية", "Hazırlığı kontrol et")}
          </button>
        </form>
        {!list.success ? (
          <p role="status">
            {t(
              "Records unavailable",
              "السجلات غير متاحة",
              "Kayıtlar kullanılamıyor",
            )}
          </p>
        ) : list.data.total === 0 ? (
          <p>
            {t(
              "No source records in this category.",
              "لا توجد سجلات مصدر في هذه الفئة.",
              "Bu kategoride kaynak kaydı yok.",
            )}
          </p>
        ) : (
          <ul>
            {list.data.records.map((item) => (
              <li key={item.id}>
                <a
                  className="ui-link"
                  href={`${root}?kind=${selected[0]}&record=${item.id}&page=${page}`}
                >
                  <bdi>{item.title ?? item.slug}</bdi>
                </a>
              </li>
            ))}
          </ul>
        )}
        {page > 1 && (
          <a
            className="ui-link"
            href={`${root}?kind=${selected[0]}&page=${page - 1}`}
          >
            {t("Previous", "السابق", "Önceki")}
          </a>
        )}
        {list.success && list.data.total > page * 20 && (
          <a
            className="ui-link"
            href={`${root}?kind=${selected[0]}&page=${page + 1}`}
          >
            {t("Next", "التالي", "Sonraki")}
          </a>
        )}
      </section>
      {record.success && (
        <section className="admin-card">
          <h2>
            <bdi>
              {record.data.translations[locale]?.title || record.data.item.slug}
            </bdi>
          </h2>
          <ul>
            {(["en", "ar", "tr"] as const).map((language) => {
              const revision = record.data.translations[language];
              return (
                <li key={language}>
                  <bdi>{language.toUpperCase()}</bdi>{" "}
                  {revision?.review === "approved"
                    ? t("Reviewed", "مُراجع", "İncelendi")
                    : revision?.complete
                      ? t(
                          "Awaiting review",
                          "بانتظار المراجعة",
                          "İnceleme bekliyor",
                        )
                      : t("Text missing", "النص مطلوب", "Metin eksik")}
                </li>
              );
            })}
            <li>
              {t("Visibility", "الظهور", "Görünürlük")}{" "}
              <bdi>{record.data.metadata.visibility}</bdi>
            </li>
            <li>
              {t("Publication status", "حالة النشر", "Yayın durumu")}{" "}
              <bdi>{record.data.item.status}</bdi>
            </li>
            <li>
              {t("Attachments", "المرفقات", "Ekler")}{" "}
              {record.data.metadata.attachments?.length ?? 0}
            </li>
            <li>
              {t("Verification", "التحقق", "Doğrulama")}{" "}
              <bdi>
                {String(record.data.metadata.fields.verification ?? "—")}
              </bdi>
            </li>
          </ul>
          <a
            className="ui-link"
            href={adminHref(locale, `content/${record.data.item.id}`)}
          >
            {t(
              "Review source record",
              "مراجعة سجل المصدر",
              "Kaynak kaydını incele",
            )}
          </a>
        </section>
      )}
    </>
  );
}

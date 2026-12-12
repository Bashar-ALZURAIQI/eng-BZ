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
import { portfolioTitles } from "../../../../../../lib/content/portfolio";

const audiences = ["professional", "academic"] as const;
const audienceState = z.object({ records: z.array(z.uuid()).nullable() });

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
  const [listResult, recordResult, audienceResults] = await Promise.all([
    client.rpc("admin_records", {
      p_locale: locale,
      p_query: "",
      p_kind: selected[0],
      p_status: "",
      p_sort: "order",
      p_offset: (page - 1) * 20,
    }),
    id.success ? client.rpc("admin_record", { p_id: id.data }) : null,
    id.success
      ? Promise.all(
          audiences.map(async (audience) => ({
            audience,
            state: audienceState.safeParse(
              (
                await client.rpc("portfolio_audience_state", {
                  p_audience: audience,
                  p_locale: locale,
                })
              ).data,
            ),
          })),
        )
      : [],
  ]);
  const list = adminRecordList.safeParse(listResult.data);
  const record = adminRecordSchema.safeParse(recordResult?.data);
  const root = adminHref(locale, "portfolio/inventory");
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const fields = record.success ? record.data.metadata.fields : {};
  const sources = [
    ...new Set(
      [
        fields.verification_url,
        fields.canonical_url,
        fields.url,
        fields.doi,
      ].filter(
        (source): source is string =>
          typeof source === "string" && !!source.trim(),
      ),
    ),
  ];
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
              {t("Current revision", "الإصدار الحالي", "Mevcut sürüm")}{" "}
              {record.data.revision} ·{" "}
              {record.data.revision === record.data.live
                ? t("Live", "منشور", "Yayında")
                : t(
                    "Unpublished changes",
                    "تغييرات غير منشورة",
                    "Yayımlanmamış değişiklikler",
                  )}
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
            <li>
              {t("Recorded sources", "المصادر المسجلة", "Kayıtlı kaynaklar")}{" "}
              {sources.length > 0 ? (
                <ul>
                  {sources.map((source) => (
                    <li key={source}>
                      <bdi>{source}</bdi>
                    </li>
                  ))}
                </ul>
              ) : (
                t(
                  "No source reference entered",
                  "لم يُدخل مرجع مصدر",
                  "Kaynak referansı girilmedi",
                )
              )}
            </li>
            {audienceResults.map(({ audience, state }) => (
              <li key={audience}>
                {portfolioTitles[audience][locale]}{" "}
                {!state.success
                  ? t(
                      "Selection unavailable",
                      "التحديد غير متاح",
                      "Seçim kullanılamıyor",
                    )
                  : state.data.records?.includes(record.data.item.id)
                    ? t("Selected", "مُختار", "Seçili")
                    : t("Not selected", "غير مختار", "Seçili değil")}
              </li>
            ))}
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

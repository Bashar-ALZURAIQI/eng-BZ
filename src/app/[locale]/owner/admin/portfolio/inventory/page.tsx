import { z } from "zod";
import { adminRead } from "../../../../../../lib/admin/data";
import {
  adminRecordList,
  adminRecordSchema,
  editorialKinds,
  visibilityLabels,
} from "../../../../../../lib/admin/editorial";
import {
  adminHref,
  phrase,
  rowLabel,
} from "../../../../../../lib/admin/labels";
import { ownerLocale } from "../../../../../../lib/owner/pages";
import {
  audienceKinds,
  portfolioTitles,
} from "../../../../../../lib/content/portfolio";
import { editorialValue } from "../../../../../../components/admin/editorial-labels";
import { AdminIcon } from "../../../../../../components/admin/admin-icon";
import "../../content/studio.css";
import "../portfolio-studio.css";

const audiences = ["professional", "academic"] as const;
const audienceState = z.object({
  records: z.array(z.uuid()).nullable(),
  choices: z.array(z.object({ item_id: z.uuid() })),
});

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
      ? Math.min(501, Math.max(1, Number(input.page)))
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
    <div className="editorial-studio portfolio-inventory">
      <header className="b3-hero portfolio-header">
        <h1>{t("Content readiness", "جاهزية المحتوى", "İçerik hazırlığı")}</h1>
        <a
          className="ui-button ui-button--outline"
          href={adminHref(locale, "portfolio")}
        >
          <AdminIcon name="portfolio" />{" "}
          {t("Portfolio Studio", "استوديو الملفات الشخصية", "Portföy Stüdyosu")}
        </a>
      </header>
      <div className="portfolio-inventory-layout">
        <section className="studio-panel">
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
            <ul className="portfolio-inventory-list">
              {list.data.records.map((item) => (
                <li key={item.id}>
                  <a
                    className="ui-link"
                    aria-current={
                      record.data?.item.id === item.id ? "page" : undefined
                    }
                    href={`${root}?kind=${selected[0]}&record=${item.id}&page=${page}`}
                  >
                    <bdi>{item.title ?? item.slug}</bdi>
                  </a>
                </li>
              ))}
            </ul>
          )}
          <nav
            className="studio-switch"
            aria-label={t("Pages", "الصفحات", "Sayfalar")}
          >
            {page > 1 && (
              <a
                className="ui-link"
                href={`${root}?kind=${selected[0]}&page=${page - 1}`}
              >
                {t("Previous", "السابق", "Önceki")}
              </a>
            )}
            <bdi>{new Intl.NumberFormat(locale).format(page)}</bdi>
            {list.success && page < 501 && list.data.total > page * 20 && (
              <a
                className="ui-link"
                href={`${root}?kind=${selected[0]}&page=${page + 1}`}
              >
                {t("Next", "التالي", "Sonraki")}
              </a>
            )}
          </nav>
        </section>
        {record.success && (
          <section className="admin-card b3-surface">
            <h2>
              <bdi>
                {record.data.translations[locale]?.title ||
                  record.data.item.slug}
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
                      : revision?.review === "rejected"
                        ? t(
                            "Revision requested",
                            "تعديلات مطلوبة",
                            "Düzeltme istendi",
                          )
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
                {rowLabel(
                  locale,
                  visibilityLabels.find(
                    ([key]) => key === record.data.metadata.visibility,
                  )!,
                )}
              </li>
              <li>
                {t("Publication status", "حالة النشر", "Yayın durumu")}{" "}
                {editorialValue(locale, record.data.item.status)}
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
                  {record.data.metadata.fields.verification
                    ? editorialValue(
                        locale,
                        String(record.data.metadata.fields.verification),
                      )
                    : "—"}
                </bdi>
              </li>
              <li>
                {t("Recorded sources", "المصادر المسجلة", "Kayıtlı kaynaklar")}{" "}
                {sources.length > 0 ? (
                  <ul>
                    {sources.map((source) => (
                      <li key={source}>
                        <bdi dir="ltr">{source}</bdi>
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
                  {state.success && (
                    <p>
                      {!(
                        [
                          "profile",
                          ...audienceKinds[audience],
                        ] as readonly string[]
                      ).includes(record.data.item.kind)
                        ? t(
                            "This content type is outside this audience.",
                            "نوع المحتوى خارج نطاق هذا الجمهور.",
                            "Bu içerik türü bu kitlenin dışında.",
                          )
                        : state.data.choices.some(
                              ({ item_id }) => item_id === record.data.item.id,
                            )
                          ? t(
                              "Available in the eligible catalog.",
                              "متاح في قائمة السجلات المؤهلة.",
                              "Uygun katalogda mevcut.",
                            )
                          : t(
                              "Absent from the current eligible catalog.",
                              "غير موجود في قائمة السجلات المؤهلة الحالية.",
                              "Geçerli uygun katalogda yok.",
                            )}
                    </p>
                  )}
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
        {!record.success && (
          <p className="studio-state" role="status">
            {id.success
              ? t(
                  "Readiness details unavailable.",
                  "تفاصيل الجاهزية غير متاحة.",
                  "Hazırlık ayrıntıları kullanılamıyor.",
                )
              : t(
                  "Select a record to check its readiness.",
                  "اختر سجلًا لفحص جاهزيته.",
                  "Hazırlığını kontrol etmek için bir kayıt seçin.",
                )}
          </p>
        )}
      </div>
    </div>
  );
}

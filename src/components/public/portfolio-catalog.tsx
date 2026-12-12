import type { Locale } from "../../lib/locales";
import { phrase } from "../../lib/admin/labels";
import { researchMaturityLabels } from "../../lib/content/portfolio";
import { loadPublishedRecords } from "../../lib/supabase/publication";
import { createPublicSupabaseClient } from "../../lib/supabase/server";
import { RecordCards } from "../published-records";

type Filters = {
  category?: string;
  issuer?: string;
  year?: string;
  kind?: string;
  maturity?: string;
};

export async function PortfolioCatalog({
  locale,
  group,
  filters,
}: {
  locale: Locale;
  group: "credentials" | "research";
  filters: Filters;
}) {
  const client = createPublicSupabaseClient();
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const rows =
    group === "credentials"
      ? await Promise.all([
          client
            .from("public_credentials")
            .select("id,category,issuer,issued_at")
            .eq("locale", locale),
          client
            .from("public_achievements")
            .select("id,issuer,awarded_at")
            .eq("locale", locale),
        ]).then(([credentials, awards]) => [
          ...(credentials.data ?? []),
          ...(awards.data ?? []).map(({ id, issuer, awarded_at }) => ({
            id,
            issuer,
            category: "achievement",
            issued_at: awarded_at,
          })),
        ])
      : ((
          await client
            .from("public_research")
            .select("id,maturity")
            .eq("locale", locale)
        ).data ?? []);
  const records = await loadPublishedRecords(
    locale,
    group === "credentials"
      ? ["credential", "achievement"]
      : ["research", "publication", "article"],
  );
  const optionLabel = (key: string, value: string) => {
    if (key === "maturity" && Object.hasOwn(researchMaturityLabels, value))
      return t(
        ...researchMaturityLabels[value as keyof typeof researchMaturityLabels],
      );
    if (key === "kind") {
      if (value === "research") return t("Research", "بحث", "Araştırma");
      if (value === "publication") return t("Publication", "منشور", "Yayın");
      if (value === "article") return t("Article", "مقالة", "Makale");
    }
    if (key === "category") {
      if (value === "achievement") return t("Achievement", "إنجاز", "Başarı");
      if (value === "award") return t("Award", "جائزة", "Ödül");
      if (value === "training") return t("Training", "تدريب", "Eğitim");
      if (value === "certification")
        return t("Certification", "شهادة", "Sertifika");
      if (value === "honor") return t("Honor", "تكريم", "Onur");
    }
    return value;
  };
  const choices =
    group === "credentials"
      ? ([
          { key: "category", label: t("Category", "الفئة", "Kategori") },
          { key: "issuer", label: t("Issuer", "الجهة المانحة", "Veren kurum") },
        ] as const)
      : ([
          { key: "kind", label: t("Type", "النوع", "Tür") },
          {
            key: "maturity",
            label: t("Research state", "حالة البحث", "Araştırma durumu"),
          },
        ] as const);
  const rawOptions = rows.flatMap((row) =>
    "category" in row
      ? [
          { key: "category", value: row.category },
          { key: "issuer", value: row.issuer },
        ]
      : [{ key: "maturity", value: row.maturity }],
  );
  const options = [
    ...rawOptions,
    ...records.map(({ kind }) => ({ key: "kind", value: kind })),
  ];
  const selected = choices.map(({ key, label }) => {
    const values = [
      ...new Set(
        options.flatMap((option) =>
          option.key === key && option.value ? [option.value] : [],
        ),
      ),
    ];
    return {
      key,
      label,
      values,
      value: values.find((value) => value === filters[key]) ?? "",
    };
  });
  const year =
    group === "credentials" &&
    typeof filters.year === "string" &&
    /^\d{4}$/.test(filters.year)
      ? filters.year
      : "";
  const visible = records.flatMap((record) => {
    const row = rows.find(({ id }) => id === record.item_id);
    if (
      year &&
      !(row && "issued_at" in row && row.issued_at?.startsWith(year + "-"))
    )
      return [];
    const match = selected.every(
      ({ key, value }) =>
        !value ||
        (key === "kind"
          ? record.kind === value
          : row &&
            key in row &&
            (row as Record<string, unknown>)[key] === value),
    );
    if (!match) return [];
    const state =
      group === "research"
        ? row && "maturity" in row && row.maturity
          ? optionLabel("maturity", row.maturity)
          : optionLabel("kind", record.kind ?? "")
        : undefined;
    return [{ ...record, state }];
  });
  return (
    <>
      {records.length > 0 && (
        <form method="get" className="page-section">
          {selected.map(({ key, label, values, value }) => (
            <label key={key}>
              {label}{" "}
              <select name={key} defaultValue={value}>
                <option value="">{t("All", "الكل", "Tümü")}</option>
                {values.map((option) => (
                  <option key={option} value={option}>
                    {optionLabel(key, option)}
                  </option>
                ))}
              </select>{" "}
            </label>
          ))}
          {group === "credentials" && (
            <label>
              {t("Issue year", "سنة الإصدار", "Veriliş yılı")}{" "}
              <input
                type="number"
                min={1000}
                max={9999}
                name="year"
                defaultValue={year}
              />{" "}
            </label>
          )}
          <button className="ui-button" type="submit">
            {t("Apply filters", "تطبيق عوامل التصفية", "Filtreleri uygula")}
          </button>
        </form>
      )}
      {visible.length ? (
        <RecordCards locale={locale} records={visible} />
      ) : (
        <p>
          {t(
            "No published records match this selection.",
            "لا توجد سجلات منشورة تطابق هذا الاختيار.",
            "Bu seçime uygun yayımlanmış kayıt yok.",
          )}
        </p>
      )}
    </>
  );
}

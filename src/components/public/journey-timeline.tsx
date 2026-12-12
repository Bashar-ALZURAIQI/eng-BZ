import type { Locale } from "../../lib/locales";
import { phrase } from "../../lib/admin/labels";
import { createPublicSupabaseClient } from "../../lib/supabase/server";
import { loadPublishedAttachments } from "../../lib/supabase/publication";
import { PublishedAttachments } from "../published-attachments";
import { loadRelatedRecords, RelatedRecords } from "./related-records";

type Filters = { year?: string; category?: string; organization?: string };

export async function JourneyTimeline({
  locale,
  filters,
}: {
  locale: Locale;
  filters: Filters;
}) {
  const client = createPublicSupabaseClient();
  const { data } = await client
    .from("public_journey")
    .select(
      "id,title,summary,category,organization,location,start_year,end_year,ongoing",
    )
    .eq("locale", locale)
    .order("start_year", { ascending: false, nullsFirst: false })
    .order("sort_order")
    .limit(100);
  const entries = data ?? [];
  const values = (key: "category" | "organization") => [
    ...new Set(entries.flatMap((record) => (record[key] ? [record[key]] : []))),
  ];
  const years = [
    ...new Set(
      entries.flatMap(({ start_year, end_year }) =>
        [start_year, end_year].flatMap((year) =>
          year === null ? [] : [String(year)],
        ),
      ),
    ),
  ].sort((a, b) => Number(b) - Number(a));
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const activeCategory = values("category").find(
    (value) => value === filters.category,
  );
  const activeOrganization = values("organization").find(
    (value) => value === filters.organization,
  );
  const yearInput =
    typeof filters.year === "string" && /^\d{4}$/.test(filters.year)
      ? filters.year
      : "";
  const year = Number(yearInput);
  const currentYear = new Date().getUTCFullYear();
  const matches = entries.filter(
    (record) =>
      (!activeCategory || record.category === activeCategory) &&
      (!activeOrganization || record.organization === activeOrganization) &&
      (!year ||
        ((record.start_year ?? record.end_year ?? Infinity) <= year &&
          (record.end_year ??
            (record.ongoing ? currentYear : record.start_year) ??
            -Infinity) >= year)),
  );
  const ids = matches.map(({ id }) => id);
  const [attachments, related] = await Promise.all([
    loadPublishedAttachments(ids.flatMap((id) => (id ? [id] : []))),
    loadRelatedRecords(locale, ids),
  ]);
  return (
    <>
      {entries.length > 0 && (
        <form method="get" className="page-section">
          <label>
            {t("Year", "السنة", "Yıl")}{" "}
            <input
              name="year"
              type="number"
              min={1000}
              max={9999}
              list="journey-years"
              defaultValue={yearInput}
            />
            <datalist id="journey-years">
              {years.map((value) => (
                <option key={value} value={value} />
              ))}
            </datalist>
          </label>{" "}
          {(
            [
              ["category", t("Category", "الفئة", "Kategori"), activeCategory],
              [
                "organization",
                t("Organization", "المؤسسة", "Kurum"),
                activeOrganization,
              ],
            ] as const
          ).map(([key, label, selected]) => (
            <label key={key}>
              {label}{" "}
              <select name={key} defaultValue={selected ?? ""}>
                <option value="">{t("All", "الكل", "Tümü")}</option>
                {values(key).map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>{" "}
            </label>
          ))}
          <button className="ui-button" type="submit">
            {t(
              "Filter milestones",
              "تصفية المحطات",
              "Dönüm noktalarını filtrele",
            )}
          </button>
        </form>
      )}
      {matches.length ? (
        <ol className="record-stack">
          {matches.map((record) => (
            <li key={record.id} className="record-row">
              <div>
                <h2>{record.title}</h2>
                <p>{record.summary}</p>
                {record.organization && <p>{record.organization}</p>}
                {record.location && (
                  <p>
                    <bdi>{record.location}</bdi>
                  </p>
                )}
                <RelatedRecords
                  locale={locale}
                  records={related.filter(
                    (entry) => entry.source_id === record.id,
                  )}
                />
                <PublishedAttachments
                  locale={locale}
                  attachments={attachments.filter(
                    (asset) => asset.content_item_id === record.id,
                  )}
                />
              </div>
              <p className="record-meta">
                <bdi>
                  {[
                    record.start_year,
                    record.ongoing
                      ? t("Present", "الآن", "Günümüz")
                      : record.end_year,
                  ]
                    .filter((value) => value !== null)
                    .filter((value, index, all) => all.indexOf(value) === index)
                    .join(" – ") ||
                    t(
                      "Date unspecified",
                      "التاريخ غير محدد",
                      "Tarih belirtilmemiş",
                    )}
                </bdi>
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p>
          {t(
            "No reviewed milestones match this selection.",
            "لا توجد محطات مُراجعة تطابق هذا الاختيار.",
            "Bu seçime uygun incelenmiş dönüm noktası yok.",
          )}
        </p>
      )}
    </>
  );
}

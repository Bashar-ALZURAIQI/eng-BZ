import { notFound } from "next/navigation";
import { PageHeader, SectionIntro } from "../../../components/page-header";
import { SkillEvidence } from "../../../components/skill-evidence";
import { RichContent } from "../../../components/rich-content";
import { Container } from "../../../components/ui";
import {
  loadRelatedRecords,
  RelatedRecords,
} from "../../../components/public/related-records";
import { contentRepository } from "../../../lib/content/repository";
import { pageMetadata } from "../../../lib/content/metadata";
import { portfolioTitles } from "../../../lib/content/portfolio";
import { isRichContent } from "../../../lib/content/rich";
import { isLocale } from "../../../lib/locales";
import { publishedDataEnabled } from "../../../lib/supabase/publication";
import { createPublicSupabaseClient } from "../../../lib/supabase/server";

type Route = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string }>;
};

export async function generateMetadata({ params }: Route) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return pageMetadata(portfolioTitles.skills[locale], "", locale, "/skills");
}

export default async function Page({ params, searchParams }: Route) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const title = portfolioTitles.skills[locale];
  const label = {
    en: {
      category: "Category",
      all: "All categories",
      filter: "Filter skills",
      skills: "Skills",
      languages: "Spoken languages",
      empty: "No reviewed skills match this selection.",
      level: "Recorded level",
    },
    ar: {
      category: "الفئة",
      all: "كل الفئات",
      filter: "تصفية المهارات",
      skills: "المهارات",
      languages: "اللغات المحكية",
      empty: "لا توجد مهارات مُراجعة تطابق هذا الاختيار.",
      level: "المستوى المسجّل",
    },
    tr: {
      category: "Kategori",
      all: "Tüm kategoriler",
      filter: "Becerileri filtrele",
      skills: "Beceriler",
      languages: "Konuşulan diller",
      empty: "Bu seçime uygun incelenmiş beceri yok.",
      level: "Kayıtlı seviye",
    },
  }[locale];
  if (!publishedDataEnabled())
    return (
      <Container as="main" id="main" tabIndex={-1} className="page">
        <PageHeader title={title} lead="" />
        <SectionIntro title={label.skills} />
        <SkillEvidence
          locale={locale}
          groups={contentRepository.listSkillGroups()}
          projects={contentRepository.listProjects()}
        />
      </Container>
    );
  const client = createPublicSupabaseClient();
  const [skills, languages] = await Promise.all([
    client
      .from("public_skills")
      .select("id,slug,title,summary,body,category,level")
      .eq("locale", locale)
      .order("sort_order"),
    client
      .from("public_languages")
      .select("id,title,summary,level")
      .eq("locale", locale)
      .order("title"),
  ]);
  const categories = [
    ...new Set(
      (skills.data ?? []).flatMap(({ category }) =>
        category ? [category] : [],
      ),
    ),
  ];
  const { category } = await searchParams;
  const active =
    typeof category === "string" && categories.includes(category)
      ? category
      : "";
  const records = (skills.data ?? []).filter(
    (skill) => !active || skill.category === active,
  );
  const related = await loadRelatedRecords(
    locale,
    records.map(({ id }) => id),
  );
  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader title={title} lead="" />
      {categories.length > 0 && (
        <form method="get" aria-label={label.filter}>
          <label>
            {label.category}{" "}
            <select name="category" defaultValue={active}>
              <option value="">{label.all}</option>
              {categories.map((value) => (
                <option value={value} key={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>{" "}
          <button className="ui-button" type="submit">
            {label.filter}
          </button>
        </form>
      )}
      {records.length ? (
        <section className="page-section">
          <SectionIntro title={label.skills} />
          <ul className="record-stack">
            {records.map(({ id, slug, title: skill, summary, level, body }) => {
              const blocks =
                body && typeof body === "object" && !Array.isArray(body)
                  ? body.blocks
                  : null;
              return (
                <li
                  className="record-row"
                  key={id}
                  id={slug ? `record-skill-${slug}` : undefined}
                >
                  <div>
                    <h3>{skill}</h3>
                    <p>{summary}</p>
                    <RelatedRecords
                      locale={locale}
                      records={related.filter(
                        (record) => record.source_id === id,
                      )}
                    />
                    {isRichContent(blocks) && blocks.length > 0 && (
                      <details>
                        <summary>
                          {
                            {
                              en: "Reviewed evidence",
                              ar: "الأدلة المُراجعة",
                              tr: "İncelenen kanıtlar",
                            }[locale]
                          }
                        </summary>
                        <RichContent blocks={blocks} />
                      </details>
                    )}
                  </div>
                  {level !== null && (
                    <p className="record-meta">
                      {label.level} <bdi>{level}/5</bdi>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <p>{label.empty}</p>
      )}
      {Boolean(languages.data?.length) && (
        <section className="page-section">
          <SectionIntro title={label.languages} />
          <ul className="record-stack">
            {languages.data?.map(({ id, title: language, summary, level }) => (
              <li className="record-row" key={id}>
                <div>
                  <h3>{language}</h3>
                  <p>{summary}</p>
                </div>
                {level && (
                  <p className="record-meta">
                    <bdi>{level}</bdi>
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Container>
  );
}

import {
  loadPublishedAttachments,
  loadPublishedRecords,
} from "../lib/supabase/publication";
import type { Database } from "../lib/supabase/database.types";
import type { Locale } from "../lib/locales";
import { localeHref } from "../lib/site";
import { copy as contentCopy } from "../lib/content/copy";
import { recordDetailPath } from "../lib/content/portfolio";
import { SectionIntro } from "./page-header";
import { PublishedAttachments } from "./published-attachments";
import { TextLink } from "./ui";
import { loadGitHubEvidence } from "../lib/integrations/github-publication";

type Records = {
  item_id: string | null;
  kind: string | null;
  slug: string | null;
  title: string | null;
  summary: string | null;
  state?: string;
}[];

export async function RecordCards({
  locale,
  records,
  featured,
  headingLevel,
}: {
  locale: Locale;
  records: Records;
  featured?: boolean;
  headingLevel?: 2 | 3;
}) {
  const Heading = (headingLevel ?? (featured ? 3 : 2)) === 3 ? "h3" : "h2";
  const [attachments, github] = await Promise.all([
    featured
      ? []
      : loadPublishedAttachments(
          records.flatMap(({ item_id }) => (item_id ? [item_id] : [])),
        ),
    loadGitHubEvidence(
      locale,
      records.flatMap(({ item_id, kind }) =>
        item_id && kind === "project" ? [item_id] : [],
      ),
    ),
  ]);
  return (
    <div className="record-grid">
      {records.map((item) => {
        const href = recordDetailPath(item.kind, item.slug);
        const repository = github.find(
          ({ project, featured }) => project === item.item_id && featured,
        );
        return item.item_id && item.title ? (
          <article
            key={item.item_id}
            className="ui-card"
            id={
              (item.kind === "experience" || item.kind === "conference") &&
              item.slug
                ? `record-${item.kind}-${item.slug}`
                : undefined
            }
          >
            <Heading>
              {href ? (
                <a className="ui-link" href={localeHref(locale, href)}>
                  {item.title}
                </a>
              ) : (
                item.title
              )}
            </Heading>
            {item.state && <p className="record-meta">{item.state}</p>}
            <p>{item.summary}</p>
            {repository && (
              <TextLink href={repository.url}>
                {contentCopy[locale].common.viewRepository}
              </TextLink>
            )}
            <PublishedAttachments
              locale={locale}
              attachments={attachments.filter(
                ({ content_item_id }) => content_item_id === item.item_id,
              )}
            />
          </article>
        ) : null;
      })}
    </div>
  );
}

export async function PublishedRecords({
  locale,
  kinds,
}: {
  locale: Locale;
  kinds: Database["app"]["Enums"]["content_kind"][];
}) {
  const records = await loadPublishedRecords(locale, kinds);
  const empty = {
    en: "No records have been published here yet.",
    ar: "لا توجد سجلات منشورة هنا بعد.",
    tr: "Burada henüz kayıt yayımlanmadı.",
  };
  return records.length ? (
    <RecordCards locale={locale} records={records} />
  ) : (
    <p>{empty[locale]}</p>
  );
}

const featuredKinds = {
  projects: "project",
  research: "research",
  credentials: "credential",
} as const;

export async function PublishedFeatured({
  locale,
  group,
  ids,
}: {
  locale: Locale;
  group: keyof typeof featuredKinds;
  ids: readonly string[];
}) {
  const records = (
    await loadPublishedRecords(locale, [featuredKinds[group]], ids)
  ).slice(0, 4);
  if (!records.length) return null;
  const copy = contentCopy[locale];
  const title = `${group}-title`;
  return (
    <section className="home-section" id={group} aria-labelledby={title}>
      <SectionIntro
        id={title}
        title={copy.sections[group]}
        action={
          <TextLink href={localeHref(locale, `/${group}`)}>
            {copy.common.viewAll}
          </TextLink>
        }
      />
      <RecordCards locale={locale} records={records} featured />
    </section>
  );
}

export async function PublishedEducation({ locale }: { locale: Locale }) {
  const records = (await loadPublishedRecords(locale, ["education"])).slice(
    0,
    3,
  );
  if (!records.length) return null;
  const copy = contentCopy[locale];
  return (
    <section
      className="home-section"
      id="education"
      aria-labelledby="education-title"
    >
      <SectionIntro
        id="education-title"
        title={copy.sections.education}
        action={
          <TextLink href={localeHref(locale, "/about")}>
            {copy.common.viewAll}
          </TextLink>
        }
      />
      <ul className="education-preview">
        {records.map((record) => (
          <li key={record.item_id}>
            <h3>{record.title}</h3>
            <p>{record.summary}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export async function PublishedPortfolioHighlights({
  locale,
}: {
  locale: Locale;
}) {
  const groups = [
    {
      id: "expertise",
      kinds: ["skill", "language"],
      link: "/skills",
      title: { en: "Expertise", ar: "الخبرات", tr: "Uzmanlık" }[locale],
    },
    {
      id: "journey",
      kinds: ["journey", "leadership", "volunteering", "achievement"],
      link: "/journey",
      title: {
        en: "Milestones and community",
        ar: "المحطات والمشاركة المجتمعية",
        tr: "Dönüm noktaları ve toplum",
      }[locale],
    },
  ] satisfies {
    id: string;
    kinds: Parameters<typeof loadPublishedRecords>[1];
    link: string;
    title: string;
  }[];
  const sections = await Promise.all(
    groups.map(async (group) => ({
      ...group,
      records: (await loadPublishedRecords(locale, group.kinds, [])).slice(
        0,
        4,
      ),
    })),
  );
  return sections.map(
    ({ id, records, link, title }) =>
      records.length > 0 && (
        <section
          className="home-section"
          id={id}
          key={id}
          aria-labelledby={`${id}-title`}
        >
          <SectionIntro
            id={`${id}-title`}
            title={title}
            action={
              <TextLink href={localeHref(locale, link)}>
                {contentCopy[locale].common.viewAll}
              </TextLink>
            }
          />
          <RecordCards locale={locale} records={records} featured />
        </section>
      ),
  );
}

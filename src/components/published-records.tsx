import {
  loadPublishedAttachments,
  loadPublishedRecords,
} from "../lib/supabase/publication";
import type { Database } from "../lib/supabase/database.types";
import type { Locale } from "../lib/locales";
import { localeHref } from "../lib/site";
import { copy as contentCopy } from "../lib/content/copy";
import { SectionIntro } from "./page-header";
import { PublishedAttachments } from "./published-attachments";
import { TextLink } from "./ui";

type Records = {
  item_id: string | null;
  kind: string | null;
  slug: string | null;
  title: string | null;
  summary: string | null;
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
  const attachments = featured
    ? []
    : await loadPublishedAttachments(
        records.flatMap(({ item_id }) => (item_id ? [item_id] : [])),
      );
  return (
    <div className="record-grid">
      {records.map((item) =>
        item.item_id && item.title ? (
          <article key={item.item_id} className="ui-card">
            <Heading>
              {item.kind === "project" && item.slug ? (
                <a
                  className="ui-link"
                  href={localeHref(locale, `/projects/${item.slug}`)}
                >
                  {item.title}
                </a>
              ) : (
                item.title
              )}
            </Heading>
            <p>{item.summary}</p>
            <PublishedAttachments
              locale={locale}
              attachments={attachments.filter(
                ({ content_item_id }) => content_item_id === item.item_id,
              )}
            />
          </article>
        ) : null,
      )}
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

import {
  portfolioTitles,
  audienceKinds,
  portfolioSections,
  type Audience,
} from "../../lib/content/portfolio";
import { loadPublishedRecords } from "../../lib/supabase/publication";
import { publishedDataEnabled } from "../../lib/supabase/publication";
import { createPublicSupabaseClient } from "../../lib/supabase/server";
import { z } from "zod";
import type { Locale } from "../../lib/locales";
import { locales } from "../../lib/locales";
import { localeHref } from "../../lib/site";
import { PageHeader, SectionIntro } from "../page-header";
import { RecordCards } from "../published-records";
import { Container, TextLink } from "../ui";

export async function AudiencePage({
  locale,
  audience,
}: {
  locale: Locale;
  audience: Audience;
}) {
  const kinds = audienceKinds[audience];
  const selected =
    audience !== "skills" && publishedDataEnabled()
      ? await createPublicSupabaseClient().rpc("portfolio_audience_records", {
          p_audience: audience,
          p_locale: locale,
        })
      : null;
  const parsed = z
    .array(
      z.object({
        item_id: z.uuid(),
        kind: z.string(),
        slug: z.string().nullable(),
        title: z.string(),
        summary: z.string().nullable(),
        featured: z.boolean(),
      }),
    )
    .safeParse(selected?.data);
  const records =
    audience === "skills"
      ? await loadPublishedRecords(locale, [...kinds])
      : parsed.success
        ? parsed.data
        : [];
  const intro = records.find((record) => record.kind === "profile");
  const language = Object.keys(locales).indexOf(locale);
  const empty = {
    en: "No reviewed records have been published here yet.",
    ar: "لا توجد سجلات مراجعة منشورة هنا بعد.",
    tr: "Henüz burada incelenmiş kayıt yayımlanmadı.",
  };
  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader
        title={portfolioTitles[audience][locale]}
        lead={intro?.summary ?? ""}
      />
      {intro?.title && <p className="prose-lead">{intro.title}</p>}
      {!records.length && <p>{empty[locale]}</p>}
      {kinds.map((kind) => {
        const group = records.filter((record) => record.kind === kind);
        if (!group.length) return null;
        return (
          <section
            key={kind}
            className="page-section"
            aria-labelledby={`portfolio-${kind}`}
          >
            <SectionIntro
              id={`portfolio-${kind}`}
              title={portfolioSections[kind][language]}
            />
            <RecordCards locale={locale} records={group} headingLevel={3} />
          </section>
        );
      })}
      {audience !== "skills" && (
        <TextLink href={localeHref(locale, "/skills")}>
          {portfolioTitles.skills[locale]}
        </TextLink>
      )}
    </Container>
  );
}

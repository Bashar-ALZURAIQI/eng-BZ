import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageEmpty, PageHeader } from "../../../components/page-header";
import {
  JourneyExplorer,
  type JourneySummary,
} from "../../../components/journey-explorer";
import { Container, TextLink } from "../../../components/ui";
import { copy as contentCopy } from "../../../lib/content/copy";
import { formatYearRange, localize } from "../../../lib/content/localize";
import { pageMetadata } from "../../../lib/content/metadata";
import { contentRepository } from "../../../lib/content/repository";
import { isLocale } from "../../../lib/locales";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = contentCopy[locale].journey;
  return pageMetadata(copy.title, copy.lead, locale, "/journey");
}

export default async function JourneyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const copy = contentCopy[locale];
  const journey = contentRepository.listJourney();

  const summaries: JourneySummary[] = journey.map((record) => ({
    id: record.id,
    category: record.category,
    title: localize(record.title, locale),
    organization: record.organization
      ? localize(record.organization, locale)
      : undefined,
    summary: localize(record.summary, locale),
    period: formatYearRange(locale, record, copy.common.present),
    year: record.startYear,
    location: record.location ? localize(record.location, locale) : undefined,
  }));

  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader title={copy.journey.title} lead={copy.journey.lead} />

      <section className="page-section" aria-labelledby="timeline-title">
        <h2 className="visually-hidden" id="timeline-title">
          {copy.journey.timelineTitle}
        </h2>
        {summaries.length > 0 ? (
          <JourneyExplorer
            records={summaries}
            labels={{
              category: copy.common.filterCategory,
              organization: copy.common.filterOrganization,
              year: copy.common.filterYear,
              all: copy.common.all,
              noResults: copy.common.noResults,
              clearFilters: copy.common.clearFilters,
              categories: {
                education: copy.journey.education,
                experience: copy.journey.experience,
                technical: copy.journey.technical,
                leadership: copy.journey.leadership,
                volunteering: copy.journey.volunteering,
                community: copy.journey.community,
                conference: copy.journey.conference,
                milestone: copy.journey.milestone,
              },
            }}
          />
        ) : (
          <PageEmpty
            title={copy.journey.emptyTitle}
            action={
              <TextLink href={`/${locale}/about`}>
                {copy.sections.about}
              </TextLink>
            }
          >
            {copy.journey.emptyBody}
          </PageEmpty>
        )}
      </section>
    </Container>
  );
}

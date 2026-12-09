import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "../../../components/page-header";
import { JourneyListing } from "../../../components/portfolio-records";
import { Container } from "../../../components/ui";
import { copy as contentCopy } from "../../../lib/content/copy";
import { pageMetadata } from "../../../lib/content/metadata";
import { contentRepository } from "../../../lib/content/repository";
import { isLocale } from "../../../lib/locales";
import { publishedDataEnabled } from "../../../lib/supabase/publication";
import { PublishedRecords } from "../../../components/published-records";

type Route = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Route): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = contentCopy[locale].journey;
  return pageMetadata(copy.title, copy.lead, locale, "/journey");
}

export default async function JourneyPage({ params }: Route) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = contentCopy[locale].journey;
  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader title={copy.title} lead={copy.lead} />
      {publishedDataEnabled() ? (
        <PublishedRecords
          locale={locale}
          kinds={[
            "journey",
            "experience",
            "leadership",
            "volunteering",
            "conference",
          ]}
        />
      ) : (
        <JourneyListing
          locale={locale}
          records={contentRepository.listJourney()}
        />
      )}
    </Container>
  );
}

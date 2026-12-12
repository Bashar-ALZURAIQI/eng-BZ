import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "../../../components/page-header";
import { JourneyListing } from "../../../components/portfolio-records";
import { Container, TextLink } from "../../../components/ui";
import { localeHref } from "../../../lib/site";
import { copy as contentCopy } from "../../../lib/content/copy";
import { pageMetadata } from "../../../lib/content/metadata";
import { contentRepository } from "../../../lib/content/repository";
import { isLocale } from "../../../lib/locales";
import { publishedDataEnabled } from "../../../lib/supabase/publication";
import { PublishedRecords } from "../../../components/published-records";
import { JourneyTimeline } from "../../../components/public/journey-timeline";

type Route = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    category?: string;
    organization?: string;
    year?: string;
  }>;
};

export async function generateMetadata({ params }: Route): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = contentCopy[locale].journey;
  return pageMetadata(copy.title, copy.lead, locale, "/journey");
}

export default async function JourneyPage({ params, searchParams }: Route) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = contentCopy[locale].journey;
  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader title={copy.title} lead={copy.lead} />
      <TextLink href={localeHref(locale, "/journey/gallery")}>
        {{ en: "Gallery", ar: "المعرض", tr: "Galeri" }[locale]}
      </TextLink>
      {publishedDataEnabled() ? (
        <>
          <JourneyTimeline locale={locale} filters={await searchParams} />
          <PublishedRecords
            locale={locale}
            kinds={["experience", "leadership", "volunteering", "conference"]}
          />
        </>
      ) : (
        <JourneyListing
          locale={locale}
          records={contentRepository.listJourney()}
        />
      )}
    </Container>
  );
}

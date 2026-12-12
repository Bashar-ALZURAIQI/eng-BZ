import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "../../../components/page-header";
import { ResearchListing } from "../../../components/portfolio-records";
import { Container } from "../../../components/ui";
import { copy as contentCopy } from "../../../lib/content/copy";
import { pageMetadata } from "../../../lib/content/metadata";
import { contentRepository } from "../../../lib/content/repository";
import { isLocale } from "../../../lib/locales";
import { publishedDataEnabled } from "../../../lib/supabase/publication";
import { PortfolioCatalog } from "../../../components/public/portfolio-catalog";

type Route = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ kind?: string; maturity?: string }>;
};

export async function generateMetadata({ params }: Route): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = contentCopy[locale].research;
  return pageMetadata(copy.title, copy.lead, locale, "/research");
}

export default async function ResearchPage({ params, searchParams }: Route) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = contentCopy[locale].research;
  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader title={copy.title} lead={copy.lead} />
      {publishedDataEnabled() ? (
        <PortfolioCatalog
          locale={locale}
          group="research"
          filters={await searchParams}
        />
      ) : (
        <ResearchListing
          locale={locale}
          records={contentRepository.listResearch()}
        />
      )}
    </Container>
  );
}

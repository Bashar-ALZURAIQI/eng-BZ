import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AboutPageContent } from "../../../components/public/about-page";
import { copy as contentCopy } from "../../../lib/content/copy";
import { pageMetadata } from "../../../lib/content/metadata";
import { isLocale } from "../../../lib/locales";
import { loadPublishedAppearance } from "../../../lib/supabase/publication";
import {
  audienceKinds,
  portfolioTitles,
  type Audience,
} from "../../../lib/content/portfolio";
import { localeHref } from "../../../lib/site";
import { Container, TextLink } from "../../../components/ui";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = contentCopy[locale].about;
  return pageMetadata(copy.title, copy.lead, locale, "/about");
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const appearance = await loadPublishedAppearance();
  return (
    <>
      <AboutPageContent locale={locale} appearance={appearance} />
      <Container
        role="navigation"
        aria-label={contentCopy[locale].about.title}
        className="page-section"
      >
        <ul className="record-stack">
          {(Object.keys(audienceKinds) as Audience[]).map((audience) => (
            <li key={audience}>
              <TextLink href={localeHref(locale, `/${audience}`)}>
                {portfolioTitles[audience][locale]}
              </TextLink>
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}

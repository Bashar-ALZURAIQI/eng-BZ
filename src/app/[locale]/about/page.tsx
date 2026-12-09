import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AboutPageContent } from "../../../components/public/about-page";
import { copy as contentCopy } from "../../../lib/content/copy";
import { pageMetadata } from "../../../lib/content/metadata";
import { isLocale } from "../../../lib/locales";
import { loadPublishedAppearance } from "../../../lib/supabase/publication";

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
  return <AboutPageContent locale={locale} appearance={appearance} />;
}

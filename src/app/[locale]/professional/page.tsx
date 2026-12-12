import { notFound } from "next/navigation";
import { AudiencePage } from "../../../components/public/audience-page";
import { pageMetadata } from "../../../lib/content/metadata";
import { portfolioTitles } from "../../../lib/content/portfolio";
import { isLocale } from "../../../lib/locales";

type Route = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Route) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return pageMetadata(
    portfolioTitles.professional[locale],
    "",
    locale,
    "/professional",
  );
}

export default async function Page({ params }: Route) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <AudiencePage locale={locale} audience="professional" />;
}

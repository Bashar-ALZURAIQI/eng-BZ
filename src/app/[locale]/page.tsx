import { notFound } from "next/navigation";
import { isLocale } from "../../lib/locales";
import { HomePageContent } from "../../components/public/home-page";
import {
  loadPublishedAppearance,
  loadPublishedSeo,
} from "../../lib/supabase/publication";

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const [appearance, seo] = await Promise.all([
    loadPublishedAppearance(),
    loadPublishedSeo(),
  ]);
  return <HomePageContent locale={locale} appearance={appearance} seo={seo} />;
}

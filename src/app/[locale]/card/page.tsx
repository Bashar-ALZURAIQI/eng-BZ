import { notFound } from "next/navigation";
import { BusinessCard } from "../../../components/public/business-card";
import { Container } from "../../../components/ui";
import { loadBusinessCard } from "../../../lib/content/business-card-data";
import { isLocale } from "../../../lib/locales";

export const dynamic = "force-dynamic";

export default async function CardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const card = await loadBusinessCard(locale);
  if (!card) notFound();
  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <BusinessCard card={card} locale={locale} />
    </Container>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SharedMedia } from "../../../components/shared-media";
import { Container } from "../../../components/ui";
import { isLocale } from "../../../lib/locales";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function SharedPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const title = { en: "Shared file", ar: "ملف مشترك", tr: "Paylaşılan dosya" }[
    locale
  ];
  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <h1>{title}</h1>
      <SharedMedia locale={locale} />
    </Container>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CvVerifyForm } from "../../../components/cv-verify-form";
import { Container } from "../../../components/ui";
import { isLocale } from "../../../lib/locales";

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default async function CvVerifyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const title = {
    en: "CV verification",
    ar: "التحقق من السيرة الذاتية",
    tr: "Özgeçmiş doğrulama",
  }[locale];
  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <h1>{title}</h1>
      <CvVerifyForm locale={locale} />
    </Container>
  );
}

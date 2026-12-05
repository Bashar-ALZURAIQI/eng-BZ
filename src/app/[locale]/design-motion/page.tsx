import { notFound } from "next/navigation";
import { MotionShowcase } from "../../../components/motion/motion-showcase";
import { PageHeader } from "../../../components/page-header";
import { Container } from "../../../components/ui";
import { isLocale } from "../../../lib/locales";
import { messages } from "../../../lib/messages";
import { showcaseCopy } from "../../../lib/motion-showcase-copy";
import "./showcase.css";

export default async function DesignMotion({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = showcaseCopy[locale];

  return (
    <Container as="main" id="main" className="page" tabIndex={-1}>
      <PageHeader title={copy.title} lead={copy.status} />
      <MotionShowcase locale={locale} pageNames={messages[locale].groups} />
    </Container>
  );
}

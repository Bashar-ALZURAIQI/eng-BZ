import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { randomUUID } from "node:crypto";
import { ContactForm } from "../../../components/public/contact-form";
import { phrase } from "../../../lib/admin/labels";
import { PageHeader, SectionIntro } from "../../../components/page-header";
import { ActionLink, Container, TextLink } from "../../../components/ui";
import { copy as contentCopy } from "../../../lib/content/copy";
import { pageMetadata } from "../../../lib/content/metadata";
import { contentRepository } from "../../../lib/content/repository";
import { isLocale } from "../../../lib/locales";
import { site } from "../../../lib/site";
import { loadBusinessCard } from "../../../lib/content/business-card-data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = contentCopy[locale].contact;
  return pageMetadata(copy.title, copy.lead, locale, "/contact");
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const copy = contentCopy[locale];
  const email = contentRepository
    .listContactChannels()
    .find(({ kind }) => kind === "email");
  const inquiries = [
    {
      title: copy.contact.collaboration,
      detail: copy.contact.collaborationBody,
    },
    { title: copy.contact.research, detail: copy.contact.researchBody },
    {
      title: copy.contact.opportunities,
      detail: copy.contact.opportunitiesBody,
    },
  ];
  const intakeEnabled = /^[a-f0-9]{64}$/.test(
    process.env.ENG_BZ_CONTACT_INTAKE_KEY ?? "",
  );
  if (intakeEnabled) await connection();
  const card = await loadBusinessCard(locale);

  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader title={copy.contact.title} lead={copy.contact.lead} />

      <section className="page-section" aria-labelledby="inquiry-title">
        <SectionIntro id="inquiry-title" title={copy.contact.inquiryTitle} />
        <div className="contact-grid">
          {email &&
            inquiries.map(({ title, detail }) => (
              <a
                className="contact-card"
                href={`${email.href}?subject=${encodeURIComponent(title)}`}
                key={title}
              >
                <h3>{title}</h3>
                <p>{detail}</p>
                <span className="contact-card-action">
                  <span className="directional-arrow" aria-hidden="true">
                    →
                  </span>
                </span>
              </a>
            ))}
        </div>
      </section>

      <section className="page-section" aria-labelledby="contact-form-title">
        <SectionIntro
          id="contact-form-title"
          title={phrase(
            locale,
            "Send an inquiry",
            "إرسال استفسار",
            "Mesaj gönder",
          )}
        />
        {intakeEnabled ? (
          <ContactForm locale={locale} requestId={randomUUID()} />
        ) : (
          <p>
            {phrase(
              locale,
              "Use the email link below to send an inquiry.",
              "استخدم رابط البريد أدناه لإرسال استفسار.",
              "Mesaj göndermek için aşağıdaki e-posta bağlantısını kullanın.",
            )}
          </p>
        )}
      </section>

      <section className="page-section" aria-labelledby="profiles-title">
        <div>
          <SectionIntro id="profiles-title" title={copy.contact.linksTitle} />
          <div className="contact-primary">
            <ActionLink href={`mailto:${site.email}`}>
              <bdi dir="ltr">{site.email}</bdi>
            </ActionLink>
            <TextLink href={site.github}>GitHub</TextLink>
            <TextLink href={site.linkedin}>LinkedIn</TextLink>
            {card && (
              <TextLink href={`/${locale}/card`}>
                {phrase(
                  locale,
                  "Digital card",
                  "البطاقة الرقمية",
                  "Dijital kart",
                )}
              </TextLink>
            )}
          </div>
        </div>
      </section>
    </Container>
  );
}

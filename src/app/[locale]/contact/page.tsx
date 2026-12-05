import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader, SectionIntro } from "../../../components/page-header";
import { ActionLink, Container, TextLink } from "../../../components/ui";
import { copy as contentCopy } from "../../../lib/content/copy";
import { pageMetadata } from "../../../lib/content/metadata";
import { contentRepository } from "../../../lib/content/repository";
import { isLocale } from "../../../lib/locales";
import { site } from "../../../lib/site";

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

  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader
        kicker={copy.contact.kicker}
        title={copy.contact.title}
        lead={copy.contact.lead}
      />

      <section className="page-section" aria-labelledby="inquiry-title">
        <SectionIntro
          index="01"
          id="inquiry-title"
          title={copy.contact.inquiryTitle}
        />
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
                  {copy.contact.emailLabel}
                  <span aria-hidden="true"> →</span>
                </span>
              </a>
            ))}
        </div>
        <p className="section-note">{copy.contact.responseNote}</p>
      </section>

      <section className="page-section" aria-labelledby="profiles-title">
        <div>
          <SectionIntro
            index="02"
            id="profiles-title"
            title={copy.contact.linksTitle}
          />
          <div className="contact-primary">
            <ActionLink href={`mailto:${site.email}`}>
              <bdi dir="ltr">{site.email}</bdi>
            </ActionLink>
            <TextLink href={site.github}>GitHub</TextLink>
            <TextLink href={site.linkedin}>LinkedIn</TextLink>
          </div>
        </div>
      </section>
    </Container>
  );
}

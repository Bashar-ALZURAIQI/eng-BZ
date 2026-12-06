import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageEmpty, PageHeader } from "../../../components/page-header";
import { Container, StatusIndicator, TextLink } from "../../../components/ui";
import { copy as contentCopy } from "../../../lib/content/copy";
import { formatEvidenceDate, localize } from "../../../lib/content/localize";
import { pageMetadata } from "../../../lib/content/metadata";
import { contentRepository } from "../../../lib/content/repository";
import { isLocale } from "../../../lib/locales";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = contentCopy[locale].credentials;
  return pageMetadata(copy.title, copy.lead, locale, "/credentials");
}

export default async function CredentialsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const copy = contentCopy[locale];
  const credentials = contentRepository.listCredentials();

  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader title={copy.credentials.title} lead={copy.credentials.lead} />

      <section
        className="page-section"
        aria-labelledby="credentials-list-title"
      >
        <h2 className="visually-hidden" id="credentials-list-title">
          {copy.sections.credentials}
        </h2>
        {credentials.length > 0 ? (
          <ul className="record-stack">
            {credentials.map((credential) => (
              <li className="record-row" key={credential.id}>
                <div>
                  <h3>{localize(credential.title, locale)}</h3>
                  <p>{localize(credential.issuer, locale)}</p>
                  {credential.issuedOn ? (
                    <time dateTime={credential.issuedOn}>
                      {formatEvidenceDate(locale, credential.issuedOn)}
                    </time>
                  ) : null}
                  <p>{localize(credential.summary, locale)}</p>
                </div>
                <StatusIndicator
                  tone={
                    credential.verification === "verified"
                      ? "success"
                      : credential.verification === "source-derived"
                        ? "info"
                        : "warning"
                  }
                >
                  {credential.verification === "verified"
                    ? copy.common.verified
                    : credential.verification === "source-derived"
                      ? copy.common.sourceDerived
                      : copy.common.unverified}
                </StatusIndicator>
                {credential.verificationUrl ? (
                  <TextLink href={credential.verificationUrl}>
                    {copy.common.verified}
                  </TextLink>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <PageEmpty
            title={copy.credentials.emptyTitle}
            action={
              <TextLink href={`/${locale}/about`}>
                {copy.sections.about}
              </TextLink>
            }
          >
            {copy.credentials.emptyBody}
          </PageEmpty>
        )}
      </section>
    </Container>
  );
}

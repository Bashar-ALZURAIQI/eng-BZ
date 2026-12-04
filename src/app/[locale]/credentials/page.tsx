import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "../../../components/page-header";
import {
  Container,
  StatePanel,
  StatusIndicator,
  TextLink,
} from "../../../components/ui";
import { copy as contentCopy } from "../../../lib/content/copy";
import { localize } from "../../../lib/content/localize";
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
      <PageHeader
        kicker={copy.credentials.kicker}
        title={copy.credentials.title}
        lead={copy.credentials.lead}
      />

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
          <StatePanel kind="empty" title={copy.credentials.emptyTitle}>
            {copy.credentials.emptyBody}
          </StatePanel>
        )}
      </section>

      <aside className="policy-panel">
        <h2>{copy.credentials.policyTitle}</h2>
        <p>{copy.credentials.policyBody}</p>
      </aside>
    </Container>
  );
}

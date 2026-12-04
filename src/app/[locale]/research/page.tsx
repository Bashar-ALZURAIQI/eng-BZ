import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader, SectionIntro } from "../../../components/page-header";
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
import type { ResearchKind } from "../../../lib/content/types";
import { isLocale } from "../../../lib/locales";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = contentCopy[locale].research;
  return pageMetadata(copy.title, copy.lead, locale, "/research");
}

export default async function ResearchPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const copy = contentCopy[locale];
  const records = contentRepository.listResearch();
  const interests = records.filter(({ kind }) => kind === "interest");
  const formal = records.filter(({ kind }) => kind !== "interest");

  const kindLabel = (kind: ResearchKind) => {
    switch (kind) {
      case "proposal":
        return copy.research.proposal;
      case "experiment":
        return copy.research.experiment;
      case "ongoing":
        return copy.research.ongoing;
      case "completed":
        return copy.research.completed;
      case "publication":
        return copy.research.publication;
      case "article":
        return copy.research.article;
      default:
        return copy.research.interest;
    }
  };

  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader
        kicker={copy.research.kicker}
        title={copy.research.title}
        lead={copy.research.lead}
      />

      <section className="page-section" aria-labelledby="interests-title">
        <SectionIntro
          index="01"
          id="interests-title"
          title={copy.research.interestsTitle}
        />
        {interests.length > 0 ? (
          <div className="research-grid">
            {interests.map((record, position) => (
              <article className="research-card" key={record.id}>
                <span className="research-card-index" aria-hidden="true">
                  {String(position + 1).padStart(2, "0")}
                </span>
                <StatusIndicator tone="info">
                  {kindLabel(record.kind)}
                </StatusIndicator>
                <h3>{localize(record.title, locale)}</h3>
                <p>{localize(record.summary, locale)}</p>
                <ul className="source-list">
                  {record.provenance.map((source) => (
                    <li key={source.label}>
                      {source.url ? (
                        <TextLink href={source.url}>{source.label}</TextLink>
                      ) : (
                        source.label
                      )}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        ) : (
          <StatePanel kind="empty" title={copy.research.emptyTitle}>
            {copy.research.emptyBody}
          </StatePanel>
        )}
      </section>

      <section className="page-section" aria-labelledby="records-title">
        <SectionIntro
          index="02"
          id="records-title"
          title={copy.research.recordsTitle}
        />
        {formal.length > 0 ? (
          <ul className="record-stack">
            {formal.map((record) => (
              <li className="record-row" key={record.id}>
                <div>
                  <h3>{localize(record.title, locale)}</h3>
                  <p>{localize(record.summary, locale)}</p>
                </div>
                <StatusIndicator
                  tone={record.kind === "publication" ? "success" : "warning"}
                >
                  {kindLabel(record.kind)}
                </StatusIndicator>
              </li>
            ))}
          </ul>
        ) : (
          <StatePanel kind="empty" title={copy.research.emptyTitle}>
            {copy.research.emptyBody}
          </StatePanel>
        )}
      </section>

      <aside className="policy-panel">
        <h2>{copy.research.policyTitle}</h2>
        <p>{copy.research.policyBody}</p>
      </aside>
    </Container>
  );
}

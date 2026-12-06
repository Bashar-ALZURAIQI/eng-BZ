import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  PageEmpty,
  PageHeader,
  SectionIntro,
} from "../../../components/page-header";
import { Container, StatusIndicator, TextLink } from "../../../components/ui";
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
      <PageHeader title={copy.research.title} lead={copy.research.lead} />

      {interests.length > 0 ? (
        <section className="page-section" aria-labelledby="interests-title">
          <SectionIntro
            id="interests-title"
            title={copy.research.interestsTitle}
          />
          <div className="research-grid">
            {interests.map((record) => (
              <article className="research-card" key={record.id}>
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
        </section>
      ) : null}
      {records.length === 0 ? (
        <PageEmpty
          title={copy.research.emptyTitle}
          action={
            <TextLink href={"/" + locale + "/contact"}>
              {copy.hero.contact}
            </TextLink>
          }
        >
          {copy.research.emptyBody}
        </PageEmpty>
      ) : null}

      {formal.length > 0 ? (
        <section className="page-section" aria-labelledby="records-title">
          <SectionIntro id="records-title" title={copy.research.recordsTitle} />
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
        </section>
      ) : null}
    </Container>
  );
}

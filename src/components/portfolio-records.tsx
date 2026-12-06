import Image from "next/image";
import { isLocalPath } from "../lib/content/rich";
import { copy as messages } from "../lib/content/copy";
import {
  formatEvidenceDate,
  formatYearRange,
  localize,
} from "../lib/content/localize";
import type {
  PublicCredential,
  PublicJourney,
  PublicProject,
  PublicResearch,
} from "../lib/content/types";
import type { Locale } from "../lib/locales";
import { localeHref, site } from "../lib/site";
import { JourneyExplorer } from "./journey-explorer";
import { PageEmpty, SectionIntro } from "./page-header";
import { ProjectExplorer } from "./project-explorer";
import { StatusIndicator, TextLink } from "./ui";

const verificationTones = {
  verified: "success",
  "source-derived": "info",
  unverified: "warning",
} as const;

const maturityTones = {
  completed: "success",
  "in-progress": "warning",
  maintained: "info",
} as const;

function verificationLabel(
  verification: PublicCredential["verification"],
  locale: Locale,
) {
  const { common } = messages[locale];
  return verification === "verified"
    ? common.verified
    : verification === "source-derived"
      ? common.sourceDerived
      : common.unverified;
}

export function FeaturedProjects({
  locale,
  projects,
  covers,
}: {
  locale: Locale;
  projects: readonly PublicProject[];
  covers?: Readonly<
    Record<string, { src: string; alt: string; width: number; height: number }>
  >;
}) {
  if (!projects.length) return null;
  const copy = messages[locale];
  return (
    <section
      className="home-section"
      id="projects"
      aria-labelledby="projects-title"
    >
      <SectionIntro
        id="projects-title"
        title={copy.sections.projects}
        action={
          <TextLink href={localeHref(locale, "/projects")}>
            {copy.common.viewAll}
          </TextLink>
        }
      />
      <div className="project-feature-list">
        {projects.map((project) => {
          const href = localeHref(locale, `/projects/${project.slug}`);
          const maturity =
            project.maturity === "in-progress"
              ? "inProgress"
              : project.maturity;
          const cover = covers?.[project.id];
          return (
            <article className="project-feature" key={project.id}>
              {cover && isLocalPath(cover.src) ? (
                <Image
                  src={cover.src}
                  alt={cover.alt}
                  width={cover.width}
                  height={cover.height}
                  className="project-cover"
                  unoptimized
                />
              ) : null}
              <div className="project-feature-body">
                <div className="record-actions">
                  <StatusIndicator tone={maturityTones[project.maturity]}>
                    {copy.projects.maturity[maturity]}
                  </StatusIndicator>
                  {project.verification === "verified" ? (
                    <StatusIndicator tone="success">
                      {copy.common.verified}
                    </StatusIndicator>
                  ) : null}
                </div>
                <h3 className="project-feature-title">
                  <TextLink href={href}>
                    {localize(project.title, locale)}
                  </TextLink>
                </h3>
                <p>{localize(project.summary, locale)}</p>
                <ul
                  className="tech-list"
                  aria-label={copy.projects.technologies}
                >
                  {project.technologies.slice(0, 6).map((technology) => (
                    <li key={technology}>
                      <bdi>{technology}</bdi>
                    </li>
                  ))}
                </ul>
                <div className="record-actions">
                  <TextLink href={href}>{copy.common.readMore}</TextLink>
                  {project.repository ? (
                    <TextLink href={project.repository}>
                      {copy.common.viewRepository}
                    </TextLink>
                  ) : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function ProjectListing({
  locale,
  projects,
}: {
  locale: Locale;
  projects: readonly PublicProject[];
}) {
  const copy = messages[locale];
  if (!projects.length) {
    return (
      <PageEmpty
        title={copy.projects.emptyTitle}
        action={<TextLink href={site.github}>GitHub</TextLink>}
      >
        {copy.projects.emptyBody}
      </PageEmpty>
    );
  }
  return (
    <section className="page-section" aria-labelledby="projects-index-title">
      <h2 className="visually-hidden" id="projects-index-title">
        {copy.projects.allProjects}
      </h2>
      <ProjectExplorer
        locale={locale}
        projects={projects.map((project) => ({
          id: project.id,
          slug: project.slug,
          title: localize(project.title, locale),
          summary: localize(project.summary, locale),
          category: project.category,
          maturity: project.maturity,
          technologies: project.technologies,
          featured: project.featured,
          repository: project.repository,
          verified: project.verification === "verified",
        }))}
        labels={{
          search: copy.common.search,
          searchPlaceholder: copy.common.searchPlaceholder,
          category: copy.common.filterCategory,
          technology: copy.common.filterTechnology,
          all: copy.common.all,
          results: copy.common.results,
          noResults: copy.common.noResults,
          clearFilters: copy.common.clearFilters,
          readMore: copy.common.readMore,
          repository: copy.common.viewRepository,
          verified: copy.common.verified,
          maturity: copy.projects.maturity,
          categories: copy.projects.categories,
        }}
      />
    </section>
  );
}

const researchKinds = [
  "interest",
  "proposal",
  "experiment",
  "ongoing",
  "completed",
  "publication",
  "article",
] as const;

export function ResearchListing({
  locale,
  records,
}: {
  locale: Locale;
  records: readonly PublicResearch[];
}) {
  const copy = messages[locale];
  if (!records.length) {
    return (
      <PageEmpty
        title={copy.research.emptyTitle}
        action={
          <TextLink href={localeHref(locale, "/contact")}>
            {copy.hero.contact}
          </TextLink>
        }
      >
        {copy.research.emptyBody}
      </PageEmpty>
    );
  }
  const grouped = Map.groupBy(records, ({ kind }) => kind);
  return researchKinds.map((kind) => {
    const entries = grouped.get(kind);
    if (!entries?.length) return null;
    const heading = `research-${kind}`;
    return (
      <section
        className="page-section research-listing"
        key={kind}
        aria-labelledby={heading}
      >
        <SectionIntro
          id={heading}
          title={
            kind === "interest"
              ? copy.research.interestsTitle
              : copy.research[kind]
          }
        />
        <ul className="record-stack">
          {entries.map((record) => (
            <li className="record-row" key={record.id}>
              <div>
                <h3>
                  {record.externalUrl ? (
                    <TextLink href={record.externalUrl}>
                      {localize(record.title, locale)}
                    </TextLink>
                  ) : (
                    localize(record.title, locale)
                  )}
                </h3>
                <p>{localize(record.summary, locale)}</p>
                {record.provenance.length ? (
                  <ul className="source-list">
                    {record.provenance.map(({ label, url }) => (
                      <li key={label}>
                        {url ? <TextLink href={url}>{label}</TextLink> : label}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              {record.year ? (
                <time className="record-meta" dateTime={String(record.year)}>
                  <bdi>
                    {new Intl.NumberFormat(locale, {
                      useGrouping: false,
                    }).format(record.year)}
                  </bdi>
                </time>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    );
  });
}

export function CredentialListing({
  locale,
  credentials,
}: {
  locale: Locale;
  credentials: readonly PublicCredential[];
}) {
  const copy = messages[locale];
  if (!credentials.length) {
    return (
      <PageEmpty
        title={copy.credentials.emptyTitle}
        action={
          <TextLink href={localeHref(locale, "/about")}>
            {copy.sections.about}
          </TextLink>
        }
      >
        {copy.credentials.emptyBody}
      </PageEmpty>
    );
  }
  return (
    <section
      className="page-section credential-listing"
      aria-labelledby="credentials-list-title"
    >
      <h2 className="visually-hidden" id="credentials-list-title">
        {copy.sections.credentials}
      </h2>
      <ul className="record-stack">
        {credentials.map((record) => (
          <li className="record-row" key={record.id}>
            <div>
              <h3>{localize(record.title, locale)}</h3>
              <p>{localize(record.issuer, locale)}</p>
              <p>{localize(record.summary, locale)}</p>
            </div>
            <div className="record-actions">
              <p className="record-meta">
                {copy.credentials.categories[record.kind]}
              </p>
              {record.issuedOn ? (
                <time dateTime={record.issuedOn}>
                  <bdi>{formatEvidenceDate(locale, record.issuedOn)}</bdi>
                </time>
              ) : null}
              <StatusIndicator tone={verificationTones[record.verification]}>
                {verificationLabel(record.verification, locale)}
              </StatusIndicator>
              {record.verificationUrl ? (
                <TextLink href={record.verificationUrl}>
                  {copy.common.verified}
                </TextLink>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function JourneyListing({
  locale,
  records,
}: {
  locale: Locale;
  records: readonly PublicJourney[];
}) {
  const copy = messages[locale];
  if (!records.length) {
    return (
      <PageEmpty
        title={copy.journey.emptyTitle}
        action={
          <TextLink href={localeHref(locale, "/about")}>
            {copy.sections.about}
          </TextLink>
        }
      >
        {copy.journey.emptyBody}
      </PageEmpty>
    );
  }
  return (
    <section className="page-section" aria-labelledby="timeline-title">
      <h2 className="visually-hidden" id="timeline-title">
        {copy.journey.timelineTitle}
      </h2>
      <JourneyExplorer
        records={records
          .toSorted(
            (left, right) => (right.startYear ?? 0) - (left.startYear ?? 0),
          )
          .map((record) => ({
            id: record.id,
            category: record.category,
            title: localize(record.title, locale),
            summary: localize(record.summary, locale),
            period: formatYearRange(locale, record, copy.common.present),
            year: record.startYear,
            organization: record.organization
              ? localize(record.organization, locale)
              : undefined,
            location: record.location
              ? localize(record.location, locale)
              : undefined,
          }))}
        labels={{
          category: copy.common.filterCategory,
          organization: copy.common.filterOrganization,
          year: copy.common.filterYear,
          all: copy.common.all,
          noResults: copy.common.noResults,
          clearFilters: copy.common.clearFilters,
          categories: {
            education: copy.journey.education,
            experience: copy.journey.experience,
            technical: copy.journey.technical,
            leadership: copy.journey.leadership,
            volunteering: copy.journey.volunteering,
            community: copy.journey.community,
            conference: copy.journey.conference,
            milestone: copy.journey.milestone,
          },
        }}
      />
    </section>
  );
}

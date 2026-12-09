import type { ComponentProps } from "react";
import { copy as contentCopy } from "../lib/content/copy";
import { formatYearRange, localize } from "../lib/content/localize";
import type {
  PublicCredential,
  PublicEducation,
  PublicJourney,
  PublicProject,
  PublicResearch,
  PublicSkillGroup,
} from "../lib/content/types";
import type { Locale } from "../lib/locales";
import { selectFeaturedRecords } from "../lib/content/featured";
import { localeHref } from "../lib/site";
import { SectionIntro } from "./page-header";
import { FeaturedProjects } from "./portfolio-records";
import { TextLink } from "./ui";

export function HomeRecordPreviews({
  locale,
  projects,
  skills,
  research,
  credentials,
  journey,
  projectCovers,
  education = [],
  featured,
}: {
  locale: Locale;
  projects: readonly PublicProject[];
  skills: readonly PublicSkillGroup[];
  research: readonly PublicResearch[];
  credentials: readonly PublicCredential[];
  journey: readonly PublicJourney[];
  projectCovers?: ComponentProps<typeof FeaturedProjects>["covers"];
  education?: readonly PublicEducation[];
  featured?: {
    projects: readonly string[];
    research: readonly string[];
    credentials: readonly string[];
  };
}) {
  const copy = contentCopy[locale];
  const groups = skills.filter(({ skills }) => skills.length > 0);
  const featuredProjects = selectFeaturedRecords(projects, featured?.projects);
  const featuredResearch = selectFeaturedRecords(research, featured?.research);
  const featuredCredentials = selectFeaturedRecords(
    credentials,
    featured?.credentials,
  );
  return (
    <>
      {education.length > 0 ? (
        <section
          className="home-section"
          id="education"
          aria-labelledby="education-title"
        >
          <SectionIntro
            id="education-title"
            title={copy.sections.education}
            action={
              <TextLink href={localeHref(locale, "/about")}>
                {copy.common.viewAll}
              </TextLink>
            }
          />
          <ul className="education-preview">
            {education.slice(0, 3).map((record) => {
              const years = formatYearRange(
                locale,
                record,
                copy.common.present,
              );
              return (
                <li key={record.id}>
                  <h3>{localize(record.programme, locale)}</h3>
                  <p>{localize(record.institution, locale)}</p>
                  <p>{localize(record.location, locale)}</p>
                  {years ? <span>{years}</span> : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <FeaturedProjects
        locale={locale}
        projects={featuredProjects.slice(0, 3)}
        covers={projectCovers}
      />

      {groups.length > 0 ? (
        <section
          className="home-section"
          id="expertise"
          aria-labelledby="expertise-title"
        >
          <SectionIntro
            id="expertise-title"
            title={copy.sections.expertise}
            action={
              <TextLink href={localeHref(locale, "/about")}>
                {copy.common.viewAll}
              </TextLink>
            }
          />
          <div className="expertise-grid">
            {groups.map((group) => (
              <div className="expertise-group" key={group.id}>
                <h3 id={`expertise-${group.id}`}>
                  {localize(group.title, locale)}
                </h3>
                <p>{localize(group.description, locale)}</p>
                <ul>
                  {group.skills.map((skill) => (
                    <li key={skill.name}>{skill.name}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {featuredResearch.length > 0 ? (
        <section
          className="home-section"
          id="research"
          aria-labelledby="research-title"
        >
          <SectionIntro
            id="research-title"
            title={copy.sections.research}
            action={
              <TextLink href={localeHref(locale, "/research")}>
                {copy.common.viewAll}
              </TextLink>
            }
          />
          <ol className="research-preview">
            {featuredResearch.slice(0, 4).map((record, index) => (
              <li key={record.id}>
                <span className="research-index" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3>{localize(record.title, locale)}</h3>
                  <p>{localize(record.summary, locale)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {featuredCredentials.length > 0 ? (
        <section
          className="home-section"
          id="credentials"
          aria-labelledby="credentials-title"
        >
          <SectionIntro
            id="credentials-title"
            title={copy.sections.credentials}
            action={
              <TextLink href={localeHref(locale, "/credentials")}>
                {copy.common.viewAll}
              </TextLink>
            }
          />
          <ul className="credential-list">
            {featuredCredentials.slice(0, 4).map((credential) => (
              <li key={credential.id}>
                <span>{localize(credential.title, locale)}</span>
                <span>{localize(credential.issuer, locale)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {journey.length > 0 ? (
        <section
          className="home-section"
          id="journey"
          aria-labelledby="journey-title"
        >
          <SectionIntro
            id="journey-title"
            title={copy.sections.journey}
            action={
              <TextLink href={localeHref(locale, "/journey")}>
                {copy.common.viewAll}
              </TextLink>
            }
          />
          <ol className="journey-preview">
            {journey
              .toSorted(
                (left, right) => (right.startYear ?? 0) - (left.startYear ?? 0),
              )
              .slice(0, 3)
              .map((record) => (
                <li key={record.id}>
                  <span className="journey-period">
                    {formatYearRange(locale, record, copy.common.present)}
                  </span>
                  <h3>{localize(record.title, locale)}</h3>
                  {record.organization ? (
                    <p className="journey-organization">
                      {localize(record.organization, locale)}
                    </p>
                  ) : null}
                  <p>{localize(record.summary, locale)}</p>
                </li>
              ))}
          </ol>
        </section>
      ) : null}
    </>
  );
}

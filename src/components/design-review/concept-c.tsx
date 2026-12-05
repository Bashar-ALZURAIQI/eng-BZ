import { copy as contentCopy } from "../../lib/content/copy";
import {
  sampleCredentials,
  sampleEducation,
  sampleExpertise,
  sampleFacts,
  sampleJourney,
  sampleProjects,
  sampleResearch,
} from "../../lib/design-review/data";
import { reviewCopy } from "../../lib/design-review/copy";
import { locales, type Locale } from "../../lib/locales";
import { messages } from "../../lib/messages";
import { localeHref, site } from "../../lib/site";
import { PortraitStage } from "../portrait-stage";
import { PreviewFooter, PreviewHeader } from "./preview-chrome";

function SectionHead({
  id,
  title,
  action,
}: {
  id: string;
  title: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="dr-c-section-head">
      <h2 id={id}>{title}</h2>
      {action ? (
        <a href={action.href}>
          {action.label}
          <span aria-hidden="true">→</span>
        </a>
      ) : null}
    </div>
  );
}

export function ConceptC({
  locale,
  concept,
}: {
  locale: Locale;
  concept: string;
}) {
  const copy = contentCopy[locale];
  const labels = messages[locale];
  const review = reviewCopy[locale];
  const maturity = (status: (typeof sampleProjects)[number]["status"]) =>
    status === "completed"
      ? copy.projects.maturity.completed
      : status === "maintained"
        ? copy.projects.maturity.maintained
        : copy.projects.maturity.inProgress;

  return (
    <div
      className="dr-c"
      lang={locale}
      dir={locales[locale].direction}
      data-review-concept="c"
    >
      <PreviewHeader locale={locale} variant="c" concept={concept} />
      <main>
        <section className="dr-c-hero" aria-labelledby="dr-c-name">
          <div className="dr-c-hero-copy">
            <p className="dr-c-kicker">{copy.hero.kicker}</p>
            <h1 className="dr-c-name" id="dr-c-name">
              {labels.name}
            </h1>
            <p className="dr-c-role">{labels.title}</p>
            <p className="dr-c-summary">{labels.summary}</p>
            <div className="dr-c-actions">
              <a className="dr-c-button" href={localeHref(locale, "/projects")}>
                {copy.hero.explore}
                <span aria-hidden="true">→</span>
              </a>
              <a
                className="dr-c-button dr-c-button--quiet"
                href={localeHref(locale, "/contact")}
              >
                {copy.hero.contact}
              </a>
            </div>
            <ul className="dr-c-links" aria-label={copy.hero.linksLabel}>
              <li>
                <a href={site.github}>GitHub</a>
              </li>
              <li>
                <a href={site.linkedin}>LinkedIn</a>
              </li>
              <li>
                <a href={`mailto:${site.email}`}>{copy.contact.emailLabel}</a>
              </li>
            </ul>
          </div>
          <figure className="dr-c-portrait">
            <PortraitStage />
          </figure>
        </section>

        <dl className="dr-c-facts">
          <div>
            <dt>{review.facts.basedIn}</dt>
            <dd>{sampleFacts.location[locale]}</dd>
          </div>
          <div>
            <dt>{review.facts.focus}</dt>
            <dd>{sampleFacts.focus[locale]}</dd>
          </div>
          <div>
            <dt>{review.facts.status}</dt>
            <dd>{sampleFacts.status[locale]}</dd>
          </div>
        </dl>

        <section className="dr-c-section" aria-labelledby="dr-c-about">
          <SectionHead
            id="dr-c-about"
            title={copy.sections.about}
            action={{
              href: localeHref(locale, "/about"),
              label: copy.common.viewAll,
            }}
          />
          <div className="dr-c-about">
            <p className="dr-c-lead">{labels.aboutText}</p>
            <div>
              <p className="dr-c-label">{review.facts.education}</p>
              <p>{labels.university}</p>
              <p className="dr-c-label">{review.facts.focus}</p>
              <p>{sampleFacts.focus[locale]}</p>
            </div>
          </div>
        </section>

        <section className="dr-c-section" aria-labelledby="dr-c-projects">
          <SectionHead
            id="dr-c-projects"
            title={copy.sections.projects}
            action={{
              href: localeHref(locale, "/projects"),
              label: copy.common.viewAll,
            }}
          />
          <ol className="dr-c-projects">
            {sampleProjects.map((project, position) => (
              <li key={project.id}>
                <span className="dr-c-project-index" aria-hidden="true">
                  {String(position + 1).padStart(2, "0")}
                </span>
                <div>
                  <div className="dr-c-project-top">
                    <h3>
                      <a href={localeHref(locale, "/projects")}>
                        {project.title[locale]}
                      </a>
                    </h3>
                    <span className="dr-c-status">
                      {maturity(project.status)}
                    </span>
                  </div>
                  <p>{project.summary[locale]}</p>
                  <ul className="dr-c-tech">
                    {project.technologies.map((technology) => (
                      <li key={technology}>{technology}</li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="dr-c-section" aria-labelledby="dr-c-expertise">
          <SectionHead id="dr-c-expertise" title={copy.sections.expertise} />
          <div className="dr-c-expertise">
            {sampleExpertise.map((group) => (
              <div key={group.id}>
                <h3>{group.title[locale]}</h3>
                <p>{group.description[locale]}</p>
                <ul>
                  {group.skills.map((skill) => (
                    <li key={skill}>{skill}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <div className="dr-c-split">
          <section className="dr-c-section" aria-labelledby="dr-c-education">
            <SectionHead id="dr-c-education" title={copy.sections.education} />
            <p className="dr-c-label">{sampleEducation.period[locale]}</p>
            <h3 className="dr-c-education-title">
              {sampleEducation.programme[locale]}
            </h3>
            <p>{sampleEducation.institution[locale]}</p>
          </section>
          <section className="dr-c-section" aria-labelledby="dr-c-research">
            <SectionHead
              id="dr-c-research"
              title={copy.sections.research}
              action={{
                href: localeHref(locale, "/research"),
                label: copy.common.viewAll,
              }}
            />
            <ol className="dr-c-research">
              {sampleResearch.map((record) => (
                <li key={record.id}>
                  <h3>{record.title[locale]}</h3>
                  <p>{record.summary[locale]}</p>
                  <span>{copy.research[record.phase]}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section className="dr-c-section" aria-labelledby="dr-c-journey">
          <SectionHead
            id="dr-c-journey"
            title={copy.sections.journey}
            action={{
              href: localeHref(locale, "/journey"),
              label: copy.common.viewAll,
            }}
          />
          <ol className="dr-c-journey">
            {sampleJourney.map((entry) => (
              <li key={entry.id}>
                <span className="dr-c-journey-period">{entry.period}</span>
                <div>
                  <h3>{entry.title[locale]}</h3>
                  <p>{entry.organization[locale]}</p>
                </div>
                <p>{entry.summary[locale]}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="dr-c-section" aria-labelledby="dr-c-credentials">
          <SectionHead
            id="dr-c-credentials"
            title={copy.sections.credentials}
            action={{
              href: localeHref(locale, "/credentials"),
              label: copy.common.viewAll,
            }}
          />
          <ul className="dr-c-credentials">
            {sampleCredentials.map((credential) => (
              <li key={credential.id}>
                <span>{credential.title[locale]}</span>
                <span>{credential.issuer[locale]}</span>
                <span>{credential.year}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="dr-c-contact" aria-labelledby="dr-c-contact-title">
          <p className="dr-c-kicker">{copy.sections.contact}</p>
          <h2 id="dr-c-contact-title">{copy.contact.title}</h2>
          <p>{copy.contact.lead}</p>
          <div className="dr-c-actions">
            <a className="dr-c-button" href={`mailto:${site.email}`}>
              {copy.contact.emailLabel}
              <span aria-hidden="true">→</span>
            </a>
            <a
              className="dr-c-button dr-c-button--quiet"
              href={localeHref(locale, "/contact")}
            >
              {copy.hero.contact}
            </a>
          </div>
          <ul className="dr-c-links" aria-label={copy.contact.linksTitle}>
            <li>
              <a href={site.github}>GitHub</a>
            </li>
            <li>
              <a href={site.linkedin}>LinkedIn</a>
            </li>
          </ul>
        </section>
      </main>
      <PreviewFooter locale={locale} variant="c" />
    </div>
  );
}

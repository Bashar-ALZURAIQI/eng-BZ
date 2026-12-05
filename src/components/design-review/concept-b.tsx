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
  index,
  id,
  title,
  action,
}: {
  index: string;
  id: string;
  title: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="dr-b-section-head">
      <span className="dr-b-index" aria-hidden="true">
        {index}
      </span>
      <h2 id={id}>{title}</h2>
      <span className="dr-b-line" aria-hidden="true" />
      {action ? (
        <a className="dr-b-view" href={action.href}>
          {action.label}
          <span aria-hidden="true">↗</span>
        </a>
      ) : null}
    </div>
  );
}

export function ConceptB({
  locale,
  concept,
}: {
  locale: Locale;
  concept: string;
}) {
  const copy = contentCopy[locale];
  const labels = messages[locale];
  const review = reviewCopy[locale];
  const [firstName, ...rest] = labels.name.split(" ");
  const lastName = rest.join(" ");
  const maturity = (status: (typeof sampleProjects)[number]["status"]) =>
    status === "completed"
      ? copy.projects.maturity.completed
      : status === "maintained"
        ? copy.projects.maturity.maintained
        : copy.projects.maturity.inProgress;

  return (
    <div
      className="dr-b"
      lang={locale}
      dir={locales[locale].direction}
      data-review-concept="b"
    >
      <PreviewHeader locale={locale} variant="b" concept={concept} />
      <main>
        <section className="dr-b-hero" aria-labelledby="dr-b-name">
          <div className="dr-b-hero-copy">
            <p className="dr-b-kicker">
              <span>{copy.hero.kicker}</span>
              <span dir="ltr">ENG.BZ / 03.1</span>
            </p>
            <h1 className="dr-b-name" id="dr-b-name">
              <span>{firstName}</span>
              <span>{lastName}</span>
            </h1>
            <p className="dr-b-role">{labels.title}</p>
            <p className="dr-b-summary">{labels.summary}</p>
            <div className="dr-b-actions">
              <a className="dr-b-button" href={localeHref(locale, "/projects")}>
                {copy.hero.explore}
                <span aria-hidden="true">→</span>
              </a>
              <a
                className="dr-b-button dr-b-button--ghost"
                href={localeHref(locale, "/contact")}
              >
                {copy.hero.contact}
              </a>
            </div>
            <ul className="dr-b-links" aria-label={copy.hero.linksLabel}>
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
          <div className="dr-b-visual">
            <div className="dr-b-visual-top" dir="ltr">
              <span>PORTRAIT / PLACEHOLDER</span>
              <span>SIGNAL 01</span>
            </div>
            <figure className="dr-b-portrait">
              <PortraitStage />
            </figure>
            <div className="dr-b-visual-bottom" dir="ltr">
              <span>39.9° N · 41.2° E</span>
              <span>ATATÜRK UNIVERSITY</span>
            </div>
          </div>
          <dl className="dr-b-facts">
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
        </section>

        <section className="dr-b-section" aria-labelledby="dr-b-about">
          <SectionHead
            index="02"
            id="dr-b-about"
            title={copy.sections.about}
            action={{
              href: localeHref(locale, "/about"),
              label: copy.common.viewAll,
            }}
          />
          <div className="dr-b-about">
            <p className="dr-b-lead">{labels.aboutText}</p>
            <div className="dr-b-about-panel">
              <p className="dr-b-panel-label">{review.facts.education}</p>
              <p>{labels.university}</p>
              <p className="dr-b-panel-label">{review.facts.focus}</p>
              <p>{sampleFacts.focus[locale]}</p>
            </div>
          </div>
        </section>

        <section className="dr-b-section" aria-labelledby="dr-b-projects">
          <SectionHead
            index="03"
            id="dr-b-projects"
            title={copy.sections.projects}
            action={{
              href: localeHref(locale, "/projects"),
              label: copy.common.viewAll,
            }}
          />
          <div className="dr-b-projects">
            {sampleProjects.map((project, position) => (
              <article className="dr-b-project" key={project.id}>
                <div className="dr-b-project-top">
                  <span className="dr-b-project-index" aria-hidden="true">
                    {String(position + 1).padStart(2, "0")}
                  </span>
                  <span className="dr-b-status">
                    {maturity(project.status)}
                  </span>
                </div>
                <h3>
                  <a href={localeHref(locale, "/projects")}>
                    {project.title[locale]}
                  </a>
                </h3>
                <p>{project.summary[locale]}</p>
                <ul
                  className="dr-b-tech"
                  aria-label={copy.projects.technologies}
                >
                  {project.technologies.map((technology) => (
                    <li key={technology}>{technology}</li>
                  ))}
                </ul>
                <span className="dr-b-project-year">{project.year}</span>
              </article>
            ))}
          </div>
        </section>

        <section className="dr-b-section" aria-labelledby="dr-b-expertise">
          <SectionHead
            index="04"
            id="dr-b-expertise"
            title={copy.sections.expertise}
          />
          <div className="dr-b-matrix">
            {sampleExpertise.map((group) => (
              <div className="dr-b-matrix-row" key={group.id}>
                <div>
                  <h3>{group.title[locale]}</h3>
                  <p>{group.description[locale]}</p>
                </div>
                <ul>
                  {group.skills.map((skill) => (
                    <li key={skill}>{skill}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="dr-b-section" aria-labelledby="dr-b-education">
          <SectionHead
            index="05"
            id="dr-b-education"
            title={copy.sections.education}
          />
          <div className="dr-b-education">
            <div>
              <p className="dr-b-panel-label">
                {sampleEducation.period[locale]}
              </p>
              <h3>{sampleEducation.programme[locale]}</h3>
              <p>{sampleEducation.institution[locale]}</p>
            </div>
            <a href={localeHref(locale, "/journey")}>
              {copy.sections.journey}
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </section>

        <section className="dr-b-section" aria-labelledby="dr-b-research">
          <SectionHead
            index="06"
            id="dr-b-research"
            title={copy.sections.research}
            action={{
              href: localeHref(locale, "/research"),
              label: copy.common.viewAll,
            }}
          />
          <ol className="dr-b-research">
            {sampleResearch.map((record, position) => (
              <li key={record.id}>
                <span className="dr-b-research-index" aria-hidden="true">
                  {String(position + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3>{record.title[locale]}</h3>
                  <p>{record.summary[locale]}</p>
                </div>
                <span className="dr-b-phase">
                  {copy.research[record.phase]}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="dr-b-section" aria-labelledby="dr-b-journey">
          <SectionHead
            index="07"
            id="dr-b-journey"
            title={copy.sections.journey}
            action={{
              href: localeHref(locale, "/journey"),
              label: copy.common.viewAll,
            }}
          />
          <ol className="dr-b-journey">
            {sampleJourney.map((entry) => (
              <li key={entry.id}>
                <span className="dr-b-journey-period">{entry.period}</span>
                <div>
                  <h3>{entry.title[locale]}</h3>
                  <p className="dr-b-journey-org">
                    {entry.organization[locale]}
                  </p>
                  <p>{entry.summary[locale]}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="dr-b-section" aria-labelledby="dr-b-credentials">
          <SectionHead
            index="08"
            id="dr-b-credentials"
            title={copy.sections.credentials}
            action={{
              href: localeHref(locale, "/credentials"),
              label: copy.common.viewAll,
            }}
          />
          <ul className="dr-b-credentials">
            {sampleCredentials.map((credential) => (
              <li key={credential.id}>
                <span className="dr-b-credential-year">{credential.year}</span>
                <span>{credential.title[locale]}</span>
                <span>{credential.issuer[locale]}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="dr-b-contact" aria-labelledby="dr-b-contact-title">
          <div className="dr-b-terminal" dir="ltr" aria-hidden="true">
            <span>$ contact --channel email</span>
            <span>→ {site.email}</span>
          </div>
          <div className="dr-b-contact-copy">
            <p className="dr-b-kicker">
              <span>09</span>
              <span>{copy.sections.contact}</span>
            </p>
            <h2 id="dr-b-contact-title">{copy.contact.title}</h2>
            <p>{copy.contact.lead}</p>
            <div className="dr-b-contact-actions">
              <a className="dr-b-button" href={`mailto:${site.email}`}>
                {copy.contact.emailLabel}
                <span aria-hidden="true">→</span>
              </a>
              <a href={site.github}>GitHub</a>
              <a href={site.linkedin}>LinkedIn</a>
            </div>
          </div>
        </section>
      </main>
      <PreviewFooter locale={locale} variant="b" />
    </div>
  );
}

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
    <div className="dr-a-section-head">
      <span className="dr-a-index" aria-hidden="true">
        {index}
      </span>
      <h2 id={id}>{title}</h2>
      <span className="dr-a-rule" aria-hidden="true" />
      {action ? (
        <a className="dr-a-view" href={action.href}>
          {action.label}
          <span aria-hidden="true">→</span>
        </a>
      ) : null}
    </div>
  );
}

export function ConceptA({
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
      className="dr-a"
      lang={locale}
      dir={locales[locale].direction}
      data-review-concept="a"
    >
      <PreviewHeader locale={locale} variant="a" concept={concept} />
      <main>
        <section className="dr-a-hero" aria-labelledby="dr-a-name">
          <div className="dr-a-hero-copy">
            <p className="dr-a-kicker">
              <span>01</span>
              {copy.hero.kicker}
            </p>
            <h1 className="dr-a-name" id="dr-a-name">
              <span>{firstName}</span>
              <span>{lastName}</span>
            </h1>
            <p className="dr-a-role">{labels.title}</p>
            <p className="dr-a-summary">{labels.summary}</p>
            <div className="dr-a-actions">
              <a className="dr-a-button" href={localeHref(locale, "/projects")}>
                {copy.hero.explore}
                <span aria-hidden="true">→</span>
              </a>
              <a
                className="dr-a-button dr-a-button--quiet"
                href={localeHref(locale, "/contact")}
              >
                {copy.hero.contact}
              </a>
            </div>
            <ul className="dr-a-links" aria-label={copy.hero.linksLabel}>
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
          <aside className="dr-a-hero-aside">
            <figure className="dr-a-portrait">
              <PortraitStage />
            </figure>
            <dl className="dr-a-meta">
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
          </aside>
        </section>

        <section className="dr-a-section" aria-labelledby="dr-a-about">
          <SectionHead
            index="02"
            id="dr-a-about"
            title={copy.sections.about}
            action={{
              href: localeHref(locale, "/about"),
              label: copy.common.viewAll,
            }}
          />
          <div className="dr-a-about">
            <p className="dr-a-lead">{labels.aboutText}</p>
            <dl className="dr-a-facts">
              <div>
                <dt>{review.facts.education}</dt>
                <dd>{labels.university}</dd>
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
          </div>
        </section>

        <section className="dr-a-section" aria-labelledby="dr-a-projects">
          <SectionHead
            index="03"
            id="dr-a-projects"
            title={copy.sections.projects}
            action={{
              href: localeHref(locale, "/projects"),
              label: copy.common.viewAll,
            }}
          />
          <ol className="dr-a-projects">
            {sampleProjects.map((project, position) => (
              <li key={project.id}>
                <span className="dr-a-project-index" aria-hidden="true">
                  {String(position + 1).padStart(2, "0")}
                </span>
                <div className="dr-a-project-body">
                  <div className="dr-a-project-top">
                    <h3>
                      <a href={localeHref(locale, "/projects")}>
                        {project.title[locale]}
                      </a>
                    </h3>
                    <span className="dr-a-project-year">{project.year}</span>
                  </div>
                  <p>{project.summary[locale]}</p>
                  <ul
                    className="dr-a-tech"
                    aria-label={copy.projects.technologies}
                  >
                    {project.technologies.map((technology) => (
                      <li key={technology}>{technology}</li>
                    ))}
                  </ul>
                  <span className="dr-a-status">
                    {maturity(project.status)}
                  </span>
                </div>
                <span className="dr-a-project-arrow" aria-hidden="true">
                  ↗
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="dr-a-section" aria-labelledby="dr-a-expertise">
          <SectionHead
            index="04"
            id="dr-a-expertise"
            title={copy.sections.expertise}
          />
          <div className="dr-a-expertise">
            {sampleExpertise.map((group) => (
              <article key={group.id}>
                <h3>{group.title[locale]}</h3>
                <p>{group.description[locale]}</p>
                <ul>
                  {group.skills.map((skill) => (
                    <li key={skill}>{skill}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section className="dr-a-section" aria-labelledby="dr-a-education">
          <SectionHead
            index="05"
            id="dr-a-education"
            title={copy.sections.education}
          />
          <div className="dr-a-education">
            <div>
              <p className="dr-a-education-programme">
                {sampleEducation.programme[locale]}
              </p>
              <p>{sampleEducation.institution[locale]}</p>
            </div>
            <p className="dr-a-education-period">
              {sampleEducation.period[locale]}
            </p>
            <a href={localeHref(locale, "/journey")}>
              {copy.sections.journey}
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </section>

        <section className="dr-a-section" aria-labelledby="dr-a-research">
          <SectionHead
            index="06"
            id="dr-a-research"
            title={copy.sections.research}
            action={{
              href: localeHref(locale, "/research"),
              label: copy.common.viewAll,
            }}
          />
          <ol className="dr-a-research">
            {sampleResearch.map((record, position) => (
              <li key={record.id}>
                <span className="dr-a-research-index" aria-hidden="true">
                  {String(position + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3>{record.title[locale]}</h3>
                  <p>{record.summary[locale]}</p>
                </div>
                <span className="dr-a-phase">
                  {copy.research[record.phase]}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="dr-a-section" aria-labelledby="dr-a-journey">
          <SectionHead
            index="07"
            id="dr-a-journey"
            title={copy.sections.journey}
            action={{
              href: localeHref(locale, "/journey"),
              label: copy.common.viewAll,
            }}
          />
          <ol className="dr-a-journey">
            {sampleJourney.map((entry) => (
              <li key={entry.id}>
                <span className="dr-a-journey-period">{entry.period}</span>
                <h3>{entry.title[locale]}</h3>
                <p className="dr-a-journey-org">{entry.organization[locale]}</p>
                <p>{entry.summary[locale]}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="dr-a-section" aria-labelledby="dr-a-credentials">
          <SectionHead
            index="08"
            id="dr-a-credentials"
            title={copy.sections.credentials}
            action={{
              href: localeHref(locale, "/credentials"),
              label: copy.common.viewAll,
            }}
          />
          <ul className="dr-a-credentials">
            {sampleCredentials.map((credential) => (
              <li key={credential.id}>
                <span>{credential.title[locale]}</span>
                <span>{credential.issuer[locale]}</span>
                <span>{credential.year}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="dr-a-contact" aria-labelledby="dr-a-contact-title">
          <div>
            <p className="dr-a-kicker">
              <span>09</span>
              {copy.sections.contact}
            </p>
            <h2 id="dr-a-contact-title">{copy.contact.title}</h2>
            <p>{copy.contact.lead}</p>
          </div>
          <div className="dr-a-contact-actions">
            <a className="dr-a-button" href={`mailto:${site.email}`}>
              {copy.contact.emailLabel}
              <span aria-hidden="true">→</span>
            </a>
            <a href={site.github}>GitHub</a>
            <a href={site.linkedin}>LinkedIn</a>
          </div>
        </section>
      </main>
      <PreviewFooter locale={locale} variant="a" />
    </div>
  );
}

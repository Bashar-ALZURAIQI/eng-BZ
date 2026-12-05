import { notFound } from "next/navigation";
import { SectionIntro } from "../../components/page-header";
import { PortraitPlaceholder } from "../../components/portrait-placeholder";
import { SignatureIntro } from "../../components/motion/signature-intro";
import { EngineeringScene } from "../../components/motion/engineering-scene";
import {
  ActionLink,
  Container,
  SectionHeading,
  SocialLinks,
  StatusIndicator,
  TextLink,
} from "../../components/ui";
import { copy as contentCopy } from "../../lib/content/copy";
import {
  formatYearRange,
  localize,
  localizeList,
} from "../../lib/content/localize";
import { contentRepository } from "../../lib/content/repository";
import type { ProjectMaturity } from "../../lib/content/types";
import { isLocale } from "../../lib/locales";
import { messages } from "../../lib/messages";
import { defaultMotion } from "../../lib/motion";
import { motionCopy } from "../../lib/motion-copy";
import { localeHref, site } from "../../lib/site";

const maturityTone = {
  completed: "success",
  "in-progress": "warning",
  maintained: "info",
} as const;

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const copy = contentCopy[locale];
  const labels = messages[locale];
  const profile = contentRepository.getProfile();
  const projects = contentRepository.listProjects();
  const featured = projects.filter(({ featured }) => featured);
  const skills = contentRepository.listSkillGroups();
  const education = contentRepository.listEducation();
  const research = contentRepository.listResearch();
  const journey = contentRepository.listJourney();
  const credentials = contentRepository.listCredentials();

  const displayName = localize(profile.name, locale);

  const explore = [
    { href: "/about", label: labels.groups.about, detail: copy.about.lead },
    {
      href: "/projects",
      label: labels.groups.projects,
      detail: copy.projects.lead,
    },
    {
      href: "/research",
      label: labels.groups.research,
      detail: copy.research.lead,
    },
    {
      href: "/credentials",
      label: labels.groups.credentials,
      detail: copy.credentials.lead,
    },
    {
      href: "/journey",
      label: labels.groups.journey,
      detail: copy.journey.lead,
    },
    {
      href: "/contact",
      label: labels.groups.contact,
      detail: copy.contact.lead,
    },
  ];

  let sectionNumber = 0;
  const nextIndex = () => String(++sectionNumber).padStart(2, "0");

  const maturityLabel = (maturity: ProjectMaturity) =>
    maturity === "completed"
      ? copy.projects.maturity.completed
      : maturity === "maintained"
        ? copy.projects.maturity.maintained
        : copy.projects.maturity.inProgress;

  return (
    <Container as="main" id="main" tabIndex={-1} className="home">
      <section id="home" className="hero" aria-labelledby="intro">
        <EngineeringScene
          page="home"
          preset={defaultMotion.presets.home}
          enabled={defaultMotion.enabled}
          local
        />
        <div className="hero-copy">
          <p className="hero-kicker">{copy.hero.kicker}</p>
          <h1 className="hero-title" id="intro">
            {displayName}
          </h1>
          <p className="hero-role">{labels.title}</p>
          <p className="hero-affiliation">
            {localize(profile.institution, locale)}
          </p>
          <p className="hero-summary">{localize(profile.summary, locale)}</p>
          <div className="hero-actions">
            <ActionLink href={localeHref(locale, "/projects")}>
              {copy.hero.explore}
              <span className="hero-arrow" aria-hidden="true">
                →
              </span>
            </ActionLink>
            <ActionLink variant="outline" href={localeHref(locale, "/contact")}>
              {copy.hero.contact}
            </ActionLink>
          </div>
          <div className="hero-links">
            <SocialLinks
              label={copy.hero.linksLabel}
              links={[
                { href: site.github, label: "GitHub" },
                { href: site.linkedin, label: "LinkedIn" },
                {
                  href: `mailto:${site.email}`,
                  label: copy.contact.emailLabel,
                },
              ]}
            />
          </div>
          <p className="hero-footnote">
            {localize(profile.positioning, locale)}
          </p>
        </div>
        <div className="hero-visual">
          <figure className="hero-portrait">
            <PortraitPlaceholder />
            <figcaption>{copy.hero.stage}</figcaption>
            {defaultMotion.enabled &&
            defaultMotion.presets.home.layers.intro ? (
              <SignatureIntro
                skip={motionCopy[locale].skip}
                focusTarget="main"
              />
            ) : null}
          </figure>
        </div>
      </section>

      {profile.biography[locale] ? (
        <section
          className="home-section"
          id="about"
          aria-labelledby="about-title"
        >
          <SectionIntro
            index={nextIndex()}
            id="about-title"
            title={copy.sections.about}
            action={
              <TextLink href={localeHref(locale, "/about")}>
                {copy.common.viewAll}
              </TextLink>
            }
          />
          <div className="about-grid">
            <p className="about-bio">{localize(profile.biography, locale)}</p>
            <dl className="about-facts">
              <div>
                <dt>{copy.about.educationTitle}</dt>
                <dd>{localize(profile.institution, locale)}</dd>
              </div>
              {profile.interests?.[locale].length ? (
                <div>
                  <dt>{copy.about.interestsTitle}</dt>
                  <dd>{localizeList(profile.interests, locale).join(" · ")}</dd>
                </div>
              ) : null}
              {profile.goals?.[locale].length ? (
                <div>
                  <dt>{copy.about.goalsTitle}</dt>
                  <dd>{localizeList(profile.goals, locale)[0]}</dd>
                </div>
              ) : null}
            </dl>
          </div>
        </section>
      ) : null}

      <section
        className="home-section home-explore"
        id="explore"
        aria-labelledby="explore-title"
      >
        <SectionIntro
          index={nextIndex()}
          id="explore-title"
          title={copy.sections.explore}
        />
        <p className="home-explore-lead">{copy.explore.lead}</p>
        <ol className="explore-index">
          {explore.map((item) => (
            <li key={item.href}>
              <a href={localeHref(locale, item.href)}>
                <span className="explore-index-label">{item.label}</span>
                <span className="explore-index-detail">{item.detail}</span>
                <span className="explore-index-arrow" aria-hidden="true">
                  →
                </span>
              </a>
            </li>
          ))}
        </ol>
      </section>

      {featured.length > 0 ? (
        <section
          className="home-section"
          id="projects"
          aria-labelledby="projects-title"
        >
          <SectionIntro
            index={nextIndex()}
            id="projects-title"
            title={copy.sections.projects}
            action={
              <TextLink href={localeHref(locale, "/projects")}>
                {copy.common.viewAll}
              </TextLink>
            }
          />
          <div className="project-feature-list">
            {featured.map((project) => (
              <article className="project-feature" key={project.id}>
                <div className="project-feature-body">
                  <StatusIndicator tone={maturityTone[project.maturity]}>
                    {maturityLabel(project.maturity)}
                  </StatusIndicator>
                  <h3 className="project-feature-title">
                    <TextLink
                      href={localeHref(locale, `/projects/${project.slug}`)}
                    >
                      {localize(project.title, locale)}
                    </TextLink>
                  </h3>
                  <p>{localize(project.summary, locale)}</p>
                  <ul
                    className="tech-list"
                    aria-label={copy.projects.technologies}
                  >
                    {project.technologies.slice(0, 4).map((technology) => (
                      <li key={technology}>{technology}</li>
                    ))}
                  </ul>
                </div>
                <TextLink
                  className="project-feature-more"
                  href={localeHref(locale, `/projects/${project.slug}`)}
                  aria-label={`${copy.common.readMore}: ${localize(project.title, locale)}`}
                >
                  <span aria-hidden="true">→</span>
                </TextLink>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {skills.length > 0 ? (
        <section
          className="home-section"
          id="expertise"
          aria-labelledby="expertise-title"
        >
          <SectionIntro
            index={nextIndex()}
            id="expertise-title"
            title={copy.sections.expertise}
          />
          <div className="expertise-grid">
            {skills.map((group) => (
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

      {education.length > 0 ? (
        <section
          className="home-section"
          id="education"
          aria-labelledby="education-title"
        >
          <SectionIntro
            index={nextIndex()}
            id="education-title"
            title={copy.sections.education}
          />
          <div className="education-band">
            <div>
              <h3>{localize(education[0].programme, locale)}</h3>
              <p>{localize(education[0].institution, locale)}</p>
            </div>
            <p className="education-period">
              {formatYearRange(locale, education[0], copy.common.present)}
            </p>
            <TextLink href={localeHref(locale, "/journey")}>
              {copy.sections.journey}
            </TextLink>
          </div>
        </section>
      ) : null}

      {credentials.length > 0 ? (
        <section
          className="home-section"
          id="credentials"
          aria-labelledby="credentials-title"
        >
          <SectionIntro
            index={nextIndex()}
            id="credentials-title"
            title={copy.sections.credentials}
          />
          <ul className="credential-list">
            {credentials.map((credential) => (
              <li key={credential.id}>
                <span>{localize(credential.title, locale)}</span>
                <span>{localize(credential.issuer, locale)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {research.length > 0 ? (
        <section
          className="home-section"
          id="research"
          aria-labelledby="research-title"
        >
          <SectionIntro
            index={nextIndex()}
            id="research-title"
            title={copy.sections.research}
            action={
              <TextLink href={localeHref(locale, "/research")}>
                {copy.common.viewAll}
              </TextLink>
            }
          />
          <ol className="research-preview">
            {research.slice(0, 4).map((record, position) => (
              <li key={record.id}>
                <span className="research-index" aria-hidden="true">
                  {String(position + 1).padStart(2, "0")}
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

      {journey.length > 0 ? (
        <section
          className="home-section"
          id="journey"
          aria-labelledby="journey-title"
        >
          <SectionIntro
            index={nextIndex()}
            id="journey-title"
            title={copy.sections.journey}
            action={
              <TextLink href={localeHref(locale, "/journey")}>
                {copy.common.viewAll}
              </TextLink>
            }
          />
          <ol className="journey-preview">
            {journey.slice(0, 3).map((record) => (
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

      <section
        className="contact-band"
        id="contact"
        aria-labelledby="contact-title"
      >
        <div>
          <p className="ui-eyebrow">{copy.sections.contact}</p>
          <SectionHeading level={2} id="contact-title">
            {copy.contact.title}
          </SectionHeading>
          <p className="contact-lead">{copy.contact.lead}</p>
        </div>
        <div className="contact-band-actions">
          <ActionLink href={`mailto:${site.email}`}>
            {copy.contact.emailLabel}
            <span aria-hidden="true">→</span>
          </ActionLink>
          <ActionLink variant="outline" href={localeHref(locale, "/contact")}>
            {copy.hero.contact}
          </ActionLink>
          <SocialLinks
            label={copy.contact.linksTitle}
            links={[
              { href: site.github, label: "GitHub" },
              { href: site.linkedin, label: "LinkedIn" },
            ]}
          />
        </div>
      </section>
    </Container>
  );
}

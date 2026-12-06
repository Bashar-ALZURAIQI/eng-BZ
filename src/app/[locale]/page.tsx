import { notFound } from "next/navigation";
import { SectionIntro } from "../../components/page-header";
import { FeaturedProjects } from "../../components/portfolio-records";
import { PortraitPlaceholder } from "../../components/portrait-placeholder";
import { SignatureIntro } from "../../components/motion/signature-intro";
import { EngineeringScene } from "../../components/motion/engineering-scene";
import {
  ActionLink,
  Container,
  SectionHeading,
  SocialLinks,
  TextLink,
} from "../../components/ui";
import { copy as contentCopy } from "../../lib/content/copy";
import {
  formatYearRange,
  localize,
  localizeList,
} from "../../lib/content/localize";
import { contentRepository } from "../../lib/content/repository";
import { isLocale } from "../../lib/locales";
import { messages } from "../../lib/messages";
import { defaultMotion } from "../../lib/motion";
import { motionCopy } from "../../lib/motion-copy";
import { localeHref, site } from "../../lib/site";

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
                <dd>
                  {localize(
                    education[0]?.institution ?? profile.institution,
                    locale,
                  )}
                </dd>
                {education[0] ? (
                  <dd>{localize(education[0].programme, locale)}</dd>
                ) : null}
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

      <FeaturedProjects locale={locale} projects={featured.slice(0, 3)} />

      {skills.length > 0 ? (
        <section
          className="home-section"
          id="expertise"
          aria-labelledby="expertise-title"
        >
          <SectionIntro id="expertise-title" title={copy.sections.expertise} />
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

      {credentials.length > 0 ? (
        <section
          className="home-section"
          id="credentials"
          aria-labelledby="credentials-title"
        >
          <SectionIntro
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
            id="research-title"
            title={copy.sections.research}
            action={
              <TextLink href={localeHref(locale, "/research")}>
                {copy.common.viewAll}
              </TextLink>
            }
          />
          <ol className="research-preview">
            {research.slice(0, 4).map((record) => (
              <li key={record.id}>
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
          <SectionHeading level={2} id="contact-title">
            {copy.contact.title}
          </SectionHeading>
          <p className="contact-lead">{copy.contact.lead}</p>
        </div>
        <div className="contact-band-actions">
          <ActionLink href={localeHref(locale, "/contact")}>
            {copy.hero.contact}
            <span className="directional-arrow" aria-hidden="true">
              →
            </span>
          </ActionLink>
        </div>
      </section>
    </Container>
  );
}

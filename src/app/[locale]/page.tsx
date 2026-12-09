import { notFound } from "next/navigation";
import { SectionIntro } from "../../components/page-header";
import { HomeRecordPreviews } from "../../components/home-record-previews";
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
import { localize, localizeList } from "../../lib/content/localize";
import { contentRepository } from "../../lib/content/repository";
import { isLocale } from "../../lib/locales";
import { messages } from "../../lib/messages";
import { appearanceMotion } from "../../lib/design/appearance-motion";
import { motionCopy } from "../../lib/motion-copy";
import { defaultSeoConfig, resolveSiteOrigin } from "../../lib/seo/seo";
import {
  buildProfilePageJsonLd,
  buildWebsiteJsonLd,
  serializeJsonLd,
} from "../../lib/seo/structured-data";
import { localeHref, site } from "../../lib/site";
import {
  loadPublishedAppearance,
  loadPublishedSeo,
  publishedDataEnabled,
} from "../../lib/supabase/publication";
import { PublishedPortrait } from "../../components/published-portrait";
import { PublishedFeatured } from "../../components/published-records";

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const [appearance, seo] = await Promise.all([
    loadPublishedAppearance(),
    loadPublishedSeo(),
  ]);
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
  const siteOrigin = resolveSiteOrigin();
  const websiteJsonLd = serializeJsonLd(
    buildWebsiteJsonLd(siteOrigin, locale, seo ?? defaultSeoConfig),
  );
  const profileJsonLd = serializeJsonLd(
    buildProfilePageJsonLd(siteOrigin, locale, seo ?? defaultSeoConfig),
  );
  const { enabled: motionEnabled, presets } = appearanceMotion(appearance);
  const motion = presets.home;
  const portrait = appearance?.portrait;
  const sectionIds = {
    identity: "home",
    about: "about",
    education: "education",
    projects: "projects",
    expertise: "expertise",
    research: "research",
    credentials: "credentials",
    journey: "journey",
    contact: "contact",
  };
  const sectionRules = appearance
    ? appearance.home.sections
        .map(
          ({ key, visible }, index) =>
            `.home>#${sectionIds[key]}{${visible ? `order:${index};` : "display:none;"}}`,
        )
        .join("")
    : "";

  return (
    <Container as="main" id="main" tabIndex={-1} className="home">
      {sectionRules && <style>{`.home{display:grid}${sectionRules}`}</style>}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: websiteJsonLd }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: profileJsonLd }}
      />
      <section id="home" className="hero" aria-labelledby="intro">
        <EngineeringScene
          page="home"
          preset={motion}
          enabled={motionEnabled}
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
        {(!portrait ||
          (portrait.pages.home && portrait.placement !== "hidden")) && (
          <div className="hero-visual">
            <figure className="hero-portrait">
              {portrait?.appearance === "derivative" ? (
                <PublishedPortrait config={portrait} locale={locale} />
              ) : (
                <PortraitPlaceholder />
              )}
              <figcaption>{copy.hero.stage}</figcaption>
              {motionEnabled && motion.layers.intro ? (
                <SignatureIntro
                  skip={motionCopy[locale].skip}
                  focusTarget="main"
                />
              ) : null}
            </figure>
          </div>
        )}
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

      {publishedDataEnabled() &&
        (["projects", "research", "credentials"] as const).map((group) => (
          <PublishedFeatured
            key={group}
            group={group}
            locale={locale}
            ids={appearance?.featured[group] ?? []}
          />
        ))}
      <HomeRecordPreviews
        locale={locale}
        projects={publishedDataEnabled() ? [] : featured}
        skills={skills}
        research={publishedDataEnabled() ? [] : research}
        credentials={publishedDataEnabled() ? [] : credentials}
        journey={journey}
      />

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

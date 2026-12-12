import { SectionIntro } from "../page-header";
import { HomeRecordPreviews } from "../home-record-previews";
import { PortraitPlaceholder } from "../portrait-placeholder";
import { SignatureIntro } from "../motion/signature-intro";
import { EngineeringScene } from "../motion/engineering-scene";
import {
  ActionLink,
  Container,
  SectionHeading,
  SocialLinks,
  TextLink,
} from "../ui";
import { copy as contentCopy } from "../../lib/content/copy";
import { localize, localizeList } from "../../lib/content/localize";
import { contentRepository } from "../../lib/content/repository";
import type { Locale } from "../../lib/locales";
import { messages } from "../../lib/messages";
import { appearanceMotion } from "../../lib/design/appearance-motion";
import {
  appearancePortraitVisible,
  type AppearanceConfig,
} from "../../lib/design/appearance";
import { motionCopy } from "../../lib/motion-copy";
import {
  defaultSeoConfig,
  resolveSiteOrigin,
  type SeoConfig,
} from "../../lib/seo/seo";
import {
  buildProfilePageJsonLd,
  buildWebsiteJsonLd,
  serializeJsonLd,
} from "../../lib/seo/structured-data";
import { localeHref, site } from "../../lib/site";
import {
  loadPublishedRecords,
  publishedDataEnabled,
} from "../../lib/supabase/publication";
import { PublishedPortrait } from "../published-portrait";
import {
  PublishedEducation,
  PublishedFeatured,
  PublishedPortfolioHighlights,
} from "../published-records";

export async function HomePageContent({
  locale,
  appearance,
  seo,
  ownerPreview = false,
}: {
  locale: Locale;
  appearance: AppearanceConfig | null;
  seo: SeoConfig | null;
  ownerPreview?: boolean;
}) {
  const copy = contentCopy[locale];
  const labels = messages[locale];
  const profile = contentRepository.getProfile();
  const projects = contentRepository.listProjects();
  const skills = contentRepository.listSkillGroups();
  const education = contentRepository.listEducation();
  const research = contentRepository.listResearch();
  const journey = contentRepository.listJourney();
  const credentials = contentRepository.listCredentials();

  const publishedProfile = publishedDataEnabled()
    ? (await loadPublishedRecords(locale, ["profile"]))[0]
    : null;
  const displayName = publishedProfile?.title ?? localize(profile.name, locale);
  const biography =
    publishedProfile?.summary ?? localize(profile.biography, locale);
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
        {(!portrait || appearancePortraitVisible(portrait, "home")) && (
          <div className="hero-visual">
            <figure className="hero-portrait">
              {portrait?.appearance === "derivative" ? (
                <PublishedPortrait
                  config={portrait}
                  locale={locale}
                  ownerPreview={ownerPreview}
                  motion={motion}
                />
              ) : (
                <PortraitPlaceholder
                  monogram={appearance?.brand.monogram}
                  motion={motion}
                  enabled={motionEnabled}
                />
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

      {biography ? (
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
            <p className="about-bio">{biography}</p>
            {profile.interests?.[locale].length ||
            profile.goals?.[locale].length ? (
              <dl className="about-facts">
                {profile.interests?.[locale].length ? (
                  <div>
                    <dt>{copy.about.interestsTitle}</dt>
                    <dd>
                      {localizeList(profile.interests, locale).join(" · ")}
                    </dd>
                  </div>
                ) : null}
                {profile.goals?.[locale].length ? (
                  <div>
                    <dt>{copy.about.goalsTitle}</dt>
                    <dd>{localizeList(profile.goals, locale)[0]}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
          </div>
        </section>
      ) : null}

      {publishedDataEnabled() && <PublishedEducation locale={locale} />}

      {publishedDataEnabled() &&
        (["projects", "research", "credentials"] as const).map((group) => (
          <PublishedFeatured
            key={group}
            group={group}
            locale={locale}
            ids={appearance?.featured[group] ?? []}
          />
        ))}
      {publishedDataEnabled() && (
        <PublishedPortfolioHighlights locale={locale} />
      )}
      {!publishedDataEnabled() && (
        <HomeRecordPreviews
          locale={locale}
          projects={publishedDataEnabled() ? [] : projects}
          skills={skills}
          research={publishedDataEnabled() ? [] : research}
          credentials={publishedDataEnabled() ? [] : credentials}
          journey={journey}
          education={publishedDataEnabled() ? [] : education}
          featured={appearance?.featured}
        />
      )}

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

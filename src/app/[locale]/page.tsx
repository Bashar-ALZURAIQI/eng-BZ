import { notFound } from "next/navigation";
import { BrandLogo } from "../../components/brand-logo";
import { PortraitPlaceholder } from "../../components/portrait-placeholder";
import { ThemeSelect } from "../../components/theme-select";
import {
  ActionLink,
  Container,
  ContentSection,
  Eyebrow,
  MobileMenu,
  Navigation,
  SectionHeading,
  SocialLinks,
} from "../../components/ui";
import { isLocale, locales } from "../../lib/locales";
import { messages } from "../../lib/messages";
import { navigation, site } from "../../lib/site";

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = messages[locale];
  const primary = navigation.flatMap(({ key, href }) =>
    href ? [{ href, label: copy.groups[key] }] : [],
  );
  const languages = Object.entries(locales).map(
    ([code, { label, direction }]) => ({
      href: `/${code}`,
      label,
      lang: code,
      dir: direction,
      current: code === locale ? ("page" as const) : undefined,
    }),
  );

  return (
    <>
      <a className="skip-link" href="#main">
        {copy.skip}
      </a>
      <Container as="header" className="site-header">
        <BrandLogo href="#home" />
        <div className="primary-nav">
          <Navigation label={copy.navigation} links={primary} />
          <MobileMenu label={copy.menu}>
            <Navigation label={copy.navigation} links={primary} />
          </MobileMenu>
        </div>
        <div className="header-controls">
          <Navigation label={copy.languages} links={languages} />
          <div className="language-compact">
            <MobileMenu label={copy.languages}>
              <Navigation label={copy.languages} links={languages} />
            </MobileMenu>
          </div>
          <ThemeSelect label={copy.themeLabel} options={copy.themes} />
        </div>
      </Container>

      <Container as="main" id="main" tabIndex={-1}>
        <section id="home" className="hero" aria-labelledby="intro">
          <div className="hero-copy">
            <Eyebrow>{copy.title}</Eyebrow>
            <h1 className="hero-title" id="intro">
              {copy.name}
            </h1>
            <p className="hero-affiliation">{copy.university}</p>
            <p className="hero-summary">{copy.summary}</p>
            <div className="hero-actions">
              <ActionLink href={site.github}>
                {copy.work}
                <span className="hero-arrow" aria-hidden="true">
                  ↗
                </span>
              </ActionLink>
              <ActionLink variant="outline" href="#contact">
                {copy.contact}
              </ActionLink>
            </div>
            <p className="hero-footnote">{copy.positioning}</p>
          </div>
          <PortraitPlaceholder />
        </section>

        <div className="home-details">
          <ContentSection id="about" aria-labelledby="about-title">
            <SectionHeading id="about-title">
              {copy.groups.about}
            </SectionHeading>
            <p>{copy.aboutText}</p>
          </ContentSection>
          <ContentSection id="contact" aria-labelledby="contact-title">
            <SectionHeading id="contact-title">
              {copy.groups.contact}
            </SectionHeading>
            <SocialLinks
              label={copy.groups.contact}
              links={[
                { href: `mailto:${site.email}`, label: site.email },
                { href: site.github, label: "GitHub" },
                { href: site.linkedin, label: "LinkedIn" },
              ]}
            />
          </ContentSection>
        </div>
      </Container>
      <Container as="footer" className="site-footer">
        <BrandLogo />
        <p>© {copy.name}</p>
      </Container>
    </>
  );
}

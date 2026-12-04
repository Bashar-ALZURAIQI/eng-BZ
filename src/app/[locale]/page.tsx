import { notFound } from "next/navigation";
import { BrandLogo } from "../../components/brand-logo";
import { PortraitPlaceholder } from "../../components/portrait-placeholder";
import { ThemeSelect } from "../../components/theme-select";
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

  return (
    <>
      <a className="skip-link" href="#main">
        {copy.skip}
      </a>
      <header className="shell site-header">
        <BrandLogo href="#home" />
        <nav aria-label={copy.navigation}>
          <ul className="link-row">
            {navigation.flatMap(({ key, href }) =>
              href
                ? [
                    <li key={key}>
                      <a href={href}>{copy.groups[key]}</a>
                    </li>,
                  ]
                : [],
            )}
          </ul>
        </nav>
        <nav aria-label={copy.languages}>
          <ul className="link-row language-row">
            {Object.entries(locales).map(([code, { label, direction }]) => (
              <li key={code}>
                <a
                  href={`/${code}`}
                  hrefLang={code}
                  lang={code}
                  dir={direction}
                  aria-current={locale === code ? "page" : undefined}
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <ThemeSelect label={copy.themeLabel} options={copy.themes} />
      </header>
      <main id="main" className="shell">
        <section id="home" className="hero" aria-labelledby="intro">
          <div className="hero-copy">
            <p className="eyebrow">{copy.title}</p>
            <h1 id="intro">{copy.name}</h1>
            <p className="university">{copy.university}</p>
            <p className="summary">{copy.summary}</p>
            <div className="link-row actions">
              <a className="button primary" href={site.github}>
                {copy.work}
              </a>
              <a className="button" href="#contact">
                {copy.contact}
              </a>
            </div>
          </div>
          <PortraitPlaceholder />
        </section>
        <div className="details">
          <section id="about" aria-labelledby="about-title">
            <h2 id="about-title">{copy.groups.about}</h2>
            <p>{copy.aboutText}</p>
          </section>
          <section id="contact" aria-labelledby="contact-title">
            <h2 id="contact-title">{copy.groups.contact}</h2>
            <ul className="link-row contact-links">
              <li>
                <a href={`mailto:${site.email}`}>
                  <bdi>{site.email}</bdi>
                </a>
              </li>
              <li>
                <a href={site.github}>GitHub</a>
              </li>
              <li>
                <a href={site.linkedin}>LinkedIn</a>
              </li>
            </ul>
          </section>
        </div>
      </main>
      <footer className="shell site-footer">
        <span dir="ltr">{site.brand}</span>
      </footer>
    </>
  );
}

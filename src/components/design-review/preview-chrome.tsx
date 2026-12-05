import { copy as contentCopy } from "../../lib/content/copy";
import { locales, type Locale } from "../../lib/locales";
import { messages } from "../../lib/messages";
import { localeHref, navigation, site } from "../../lib/site";

type Variant = "a" | "b" | "c";

export function PreviewHeader({
  locale,
  variant,
  concept,
}: {
  locale: Locale;
  variant: Variant;
  concept: string;
}) {
  const labels = messages[locale];
  const copy = contentCopy[locale];
  const links = navigation.map(({ key, href }) => ({
    href: localeHref(locale, href),
    label: labels.groups[key],
    current: href === "",
  }));
  const languageLinks = Object.entries(locales).map(([code, { label }]) => ({
    code,
    href: `/${code}/design-review?concept=${concept}`,
    label,
  }));

  return (
    <header className={`dr-header dr-header--${variant}`}>
      <a
        className="dr-brand"
        href={localeHref(locale, "")}
        aria-label={`${site.brand} — ${labels.name}`}
        dir="ltr"
      >
        {site.brand}
      </a>
      <nav className="dr-nav" aria-label={labels.navigation}>
        <ul>
          {links.map(({ href, label, current }) => (
            <li key={href}>
              <a href={href} aria-current={current ? "page" : undefined}>
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="dr-header-end">
        <div className="dr-langs" aria-label={labels.languages}>
          {languageLinks.map(({ code, href, label }) => (
            <a
              key={code}
              href={href}
              hrefLang={code}
              aria-current={code === locale ? "page" : undefined}
              title={label}
            >
              {code.toUpperCase()}
            </a>
          ))}
        </div>
        <a className="dr-header-cta" href={localeHref(locale, "/contact")}>
          {copy.hero.contact}
        </a>
        <details className="dr-mobile-menu">
          <summary>{labels.menu}</summary>
          <div className="dr-mobile-panel">
            <nav aria-label={labels.navigation}>
              <ul>
                {links.map(({ href, label, current }) => (
                  <li key={href}>
                    <a href={href} aria-current={current ? "page" : undefined}>
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="dr-mobile-langs" aria-label={labels.languages}>
              {languageLinks.map(({ code, href, label }) => (
                <a
                  key={code}
                  href={href}
                  hrefLang={code}
                  aria-current={code === locale ? "page" : undefined}
                >
                  {label}
                </a>
              ))}
            </div>
          </div>
        </details>
      </div>
    </header>
  );
}

export function PreviewFooter({
  locale,
  variant,
}: {
  locale: Locale;
  variant: Variant;
}) {
  const labels = messages[locale];
  const copy = contentCopy[locale];
  return (
    <footer className={`dr-footer dr-footer--${variant}`}>
      <div className="dr-footer-brand">
        <span className="dr-footer-wordmark" dir="ltr">
          {site.brand}
        </span>
        <p>{copy.footer.tagline}</p>
      </div>
      <nav className="dr-footer-nav" aria-label={copy.footer.navigation}>
        <h2>{copy.footer.navigation}</h2>
        <ul>
          {navigation.map(({ key, href }) => (
            <li key={key}>
              <a href={localeHref(locale, href)}>{labels.groups[key]}</a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="dr-footer-connect">
        <h2>{copy.footer.connect}</h2>
        <ul>
          <li>
            <a href={`mailto:${site.email}`}>{copy.contact.emailLabel}</a>
          </li>
          <li>
            <a href={site.github}>GitHub</a>
          </li>
          <li>
            <a href={site.linkedin}>LinkedIn</a>
          </li>
        </ul>
      </div>
      <p className="dr-footer-legal">
        © {new Date().getFullYear()} {labels.name} · {copy.footer.rights}
      </p>
    </footer>
  );
}

import { copy as contentCopy } from "../lib/content/copy";
import type { Locale } from "../lib/locales";
import { messages } from "../lib/messages";
import { localeHref, navigation, site } from "../lib/site";
import { BrandLogo } from "./brand-logo";
import { Container, SocialLinks } from "./ui";
import type { AppearanceConfig } from "../lib/design/appearance";

export function SiteFooter({
  locale,
  visual,
}: {
  locale: Locale;
  visual?: Pick<AppearanceConfig, "footer" | "brand">;
}) {
  const copy = contentCopy[locale];
  const labels = messages[locale];
  return (
    <Container
      as="footer"
      className={`site-footer${visual?.footer.grouped === false ? " site-footer--flat" : ""}`}
    >
      <div className="footer-brand">
        <BrandLogo href={localeHref(locale, "")} assets={visual?.brand} />
        {visual?.footer.showTagline !== false && <p>{copy.footer.tagline}</p>}
      </div>
      <nav className="footer-nav" aria-label={copy.footer.navigation}>
        <h2 className="footer-heading">{copy.footer.navigation}</h2>
        <ul>
          {navigation.map(({ key, href }) => (
            <li key={key}>
              <a href={localeHref(locale, href)}>{labels.groups[key]}</a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="footer-connect">
        <h2 className="footer-heading">{copy.footer.connect}</h2>
        <SocialLinks
          label={copy.footer.connect}
          links={[
            { href: `mailto:${site.email}`, label: copy.contact.emailLabel },
            { href: site.github, label: "GitHub" },
            { href: site.linkedin, label: "LinkedIn" },
          ]}
        />
      </div>
      <p className="footer-legal">
        © {new Date().getFullYear()} {labels.name} · {copy.footer.rights}
      </p>
    </Container>
  );
}

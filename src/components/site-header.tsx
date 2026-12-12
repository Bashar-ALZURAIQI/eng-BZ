"use client";

import { usePathname } from "next/navigation";
import { locales, type Locale } from "../lib/locales";
import type { Messages } from "../lib/messages";
import { motionCopy } from "../lib/motion-copy";
import { localeHref, navigation, switchLocaleHref } from "../lib/site";
import { BrandLogo } from "./brand-logo";
import { MotionPreferenceControl } from "./motion/motion-preference";
import { ThemeSelect } from "./theme-select";
import { SearchDialog } from "./search-dialog";
import { Container, MobileMenu, Navigation } from "./ui";
import type { AppearanceConfig } from "../lib/design/appearance";

export function SiteHeader({
  locale,
  copy,
  visual,
  pathnameOverride,
}: {
  locale: Locale;
  copy: Messages;
  visual?: Pick<AppearanceConfig, "header" | "brand" | "internalPages">;
  pathnameOverride?: string;
}) {
  const currentPathname = usePathname();
  const pathname =
    pathnameOverride ?? currentPathname ?? localeHref(locale, "");
  const home = localeHref(locale, "");
  const isHome = pathname === home || pathname === `${home}/`;
  const internalSpacious =
    !isHome && visual?.internalPages.compactHeader === false;

  const primary = navigation.map(({ key, href }) => ({
    href: localeHref(locale, href),
    label: copy.groups[key],
    current:
      href === ""
        ? pathname === home || pathname === `${home}/`
          ? ("page" as const)
          : undefined
        : pathname === localeHref(locale, href) ||
            pathname.startsWith(`${localeHref(locale, href)}/`)
          ? ("page" as const)
          : undefined,
  }));

  const languages = Object.entries(locales).map(([code, { label }]) => ({
    href: switchLocaleHref(pathname, code),
    label: code.toUpperCase(),
    accessibleLabel: `${code.toUpperCase()} ${label}`,
    lang: code,
    dir: "ltr" as const,
    current: code === locale ? ("page" as const) : undefined,
  }));

  return (
    <Container
      as="header"
      className={`site-header${visual?.header.sticky === false ? " site-header--static" : ""}${visual?.header.compact === false ? " site-header--spacious" : ""}${internalSpacious ? " site-header--internal-spacious" : ""}`}
    >
      <BrandLogo href={home} assets={visual?.brand} priority />
      <div className="primary-nav">
        <Navigation label={copy.navigation} links={primary} />
        <MobileMenu label={copy.menu}>
          <Navigation label={copy.navigation} links={primary} />
        </MobileMenu>
      </div>
      <div className="header-controls">
        {!pathname.startsWith(localeHref(locale, "/owner")) && (
          <SearchDialog locale={locale} />
        )}
        <div className="language-list">
          <Navigation label={copy.languages} links={languages} />
        </div>
        <div className="language-compact">
          <MobileMenu
            label={locale.toUpperCase()}
            accessibleLabel={`${locale.toUpperCase()} ${copy.languages}`}
          >
            <Navigation label={copy.languages} links={languages} />
          </MobileMenu>
        </div>
        <ThemeSelect label={copy.themeLabel} options={copy.themes} />
        {visual?.header.showMotionControl !== false && (
          <MotionPreferenceControl copy={motionCopy[locale]} />
        )}
      </div>
    </Container>
  );
}

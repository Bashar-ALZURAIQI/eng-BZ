export const site = {
  brand: "eng.BZ",
  github: "https://github.com/Bashar-ALZURAIQI",
  linkedin: "https://www.linkedin.com/in/bashar-alzuraiqi/",
  email: "eng.bashar.alzuraiqi@gmail.com",
} as const;

/**
 * The seven approved primary groups. `href` is locale-relative; use
 * `localeHref` when rendering a link.
 */
export const navigation = [
  { key: "home", href: "" },
  { key: "about", href: "/about" },
  { key: "projects", href: "/projects" },
  { key: "research", href: "/research" },
  { key: "credentials", href: "/credentials" },
  { key: "journey", href: "/journey" },
  { key: "contact", href: "/contact" },
] as const;

export const publicRoutes = navigation.map(({ href }) => href);

export function localeHref(locale: string, href: string) {
  return `/${locale}${href}`;
}

/** Replace the locale segment while keeping the rest of the path. */
export function switchLocaleHref(pathname: string, locale: string) {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[1] === "design") return `/${locale}`;
  if (segments.length === 0) return `/${locale}`;
  return `/${[locale, ...segments.slice(1)].join("/")}`;
}

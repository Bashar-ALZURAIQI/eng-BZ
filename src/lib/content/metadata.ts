import type { Metadata } from "next";
import type { Locale } from "../locales";
import { localeHref, site } from "../site";

export function pageMetadata(
  title: string,
  description: string,
  locale: Locale,
  route: string,
): Metadata {
  return {
    title: `${title} | ${site.brand}`,
    description,
    robots: { index: false, follow: false },
    alternates: {
      canonical: localeHref(locale, route),
      languages: {
        en: localeHref("en", route),
        ar: localeHref("ar", route),
        tr: localeHref("tr", route),
      },
    },
  };
}

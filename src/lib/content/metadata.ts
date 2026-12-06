import type { Metadata } from "next";
import type { Locale } from "../locales";
import { defaultSeoConfig, isIndexingEnabled } from "../seo/seo";
import { localeHref, site } from "../site";

export function pageMetadata(
  title: string,
  description: string,
  locale: Locale,
  route: string,
): Metadata {
  const indexable = isIndexingEnabled(defaultSeoConfig);
  return {
    title: `${title} | ${site.brand}`,
    description,
    robots: indexable
      ? { index: true, follow: true }
      : { index: false, follow: false },
    alternates: {
      canonical: localeHref(locale, route),
      languages: {
        en: localeHref("en", route),
        ar: localeHref("ar", route),
        tr: localeHref("tr", route),
        "x-default": localeHref("en", route),
      },
    },
  };
}

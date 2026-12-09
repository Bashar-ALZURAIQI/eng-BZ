import type { Metadata } from "next";
import type { Locale } from "../locales";
import { defaultSeoConfig, isIndexingEnabled } from "../seo/seo";
import { localeHref, site } from "../site";
import { loadPublishedSeo } from "../supabase/publication";
import { isSocialImage } from "../design/brand-assets";

export async function pageMetadata(
  title: string,
  description: string,
  locale: Locale,
  route: string,
): Promise<Metadata> {
  const published = await loadPublishedSeo();
  const config = published ?? defaultSeoConfig;
  const entry = published?.routes.find((page) => page.path === route);
  const info = entry?.translations[locale];
  const localizedTitle = info?.title ?? title;
  const template = config.siteDefaults.titleTemplate[locale];
  const fullTitle = template.includes("{title}")
    ? template.replaceAll("{title}", () => localizedTitle)
    : `${localizedTitle} | ${site.brand}`;
  const summary =
    info?.description ||
    description ||
    config.siteDefaults.defaultDescription[locale];
  const image =
    published &&
    [entry?.socialImage, config.siteDefaults.socialImage].find(
      (candidate) => candidate && isSocialImage(candidate),
    );
  const indexable = isIndexingEnabled(config) && (entry?.indexable ?? true);
  const canonical = (language: Locale) => {
    const path = localeHref(language, route);
    return published?.indexingPolicy.verifiedDomain
      ? `https://${published.indexingPolicy.verifiedDomain}${path}`
      : path;
  };
  return {
    title: fullTitle,
    description: summary,
    ...(image
      ? {
          openGraph: {
            title: fullTitle,
            description: summary,
            images: [image],
          },
          twitter: { card: config.siteDefaults.twitterCard, images: [image] },
        }
      : {}),
    robots: indexable
      ? { index: true, follow: true }
      : { index: false, follow: false },
    alternates: {
      canonical: canonical(locale),
      languages: {
        en: canonical("en"),
        ar: canonical("ar"),
        tr: canonical("tr"),
        "x-default": canonical("en"),
      },
    },
  };
}

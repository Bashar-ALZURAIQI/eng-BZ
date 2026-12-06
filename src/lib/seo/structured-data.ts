import type { Locale } from "../locales.ts";
import { defaultSeoConfig, type SeoConfig } from "./seo.ts";

export function serializeJsonLd(payload: unknown): string {
  return JSON.stringify(payload)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildWebsiteJsonLd(
  origin: string,
  locale: Locale,
  config: SeoConfig = defaultSeoConfig,
) {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: `${config.identity.canonicalNames[locale]} · ${config.identity.brand}`,
    alternateName: config.identity.alternateSpellings,
    url: `${cleanOrigin}/${locale}`,
    inLanguage: locale,
  };
}

export function buildPersonJsonLd(
  origin: string,
  locale: Locale,
  config: SeoConfig = defaultSeoConfig,
) {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: config.identity.canonicalNames[locale],
    alternateName: config.identity.alternateSpellings,
    jobTitle: config.identity.roleLabel[locale],
    affiliation: {
      "@type": "CollegeOrUniversity",
      name: config.identity.institution[locale],
    },
    url: `${cleanOrigin}/${locale}`,
    sameAs: [...config.identity.sameAs],
  };
}

export function buildProfilePageJsonLd(
  origin: string,
  locale: Locale,
  config: SeoConfig = defaultSeoConfig,
) {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: `${cleanOrigin}/${locale}`,
    inLanguage: locale,
    mainEntity: buildPersonJsonLd(cleanOrigin, locale, config),
  };
}

export function buildBreadcrumbJsonLd(
  origin: string,
  items: readonly { readonly name: string; readonly path: string }[],
) {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${cleanOrigin}${item.path}`,
    })),
  };
}

export function buildArticleJsonLd(
  origin: string,
  locale: Locale,
  article: {
    readonly title: string;
    readonly summary: string;
    readonly path: string;
    readonly status: "published" | "draft" | "archived";
    readonly visibility:
      | "private"
      | "restricted"
      | "public-view-only"
      | "public-download"
      | "public_view_only"
      | "public_download";
    readonly publishedAt?: string;
  },
  config: SeoConfig = defaultSeoConfig,
) {
  if (
    article.status !== "published" ||
    (article.visibility !== "public-view-only" &&
      article.visibility !== "public-download" &&
      article.visibility !== "public_view_only" &&
      article.visibility !== "public_download")
  ) {
    throw new Error(
      "Non-public or unpublished articles cannot produce public structured data.",
    );
  }
  const cleanOrigin = origin.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.summary,
    inLanguage: locale,
    url: `${cleanOrigin}${article.path}`,
    datePublished: article.publishedAt,
    author: {
      "@type": "Person",
      name: config.identity.canonicalNames[locale],
      url: `${cleanOrigin}/${locale}`,
    },
  };
}

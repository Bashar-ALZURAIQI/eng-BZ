import type { MetadataRoute } from "next";
import {
  defaultSeoConfig,
  isIndexingEnabled,
  resolveSiteOrigin,
} from "../lib/seo/seo";

export default function robots(): MetadataRoute.Robots {
  if (!isIndexingEnabled(defaultSeoConfig)) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    };
  }
  const origin = resolveSiteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin/",
        "/en/owner",
        "/ar/owner",
        "/tr/owner",
        "/en/design",
        "/ar/design",
        "/tr/design",
        "/en/design-*",
        "/ar/design-*",
        "/tr/design-*",
      ],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}

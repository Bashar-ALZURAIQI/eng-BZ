import type { MetadataRoute } from "next";
import { contentRepository } from "../lib/content/repository";
import {
  buildPublicSitemapEntries,
  defaultSeoConfig,
  resolveSiteOrigin,
} from "../lib/seo/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = resolveSiteOrigin();
  const projects = contentRepository.listProjects();
  return buildPublicSitemapEntries(origin, projects, defaultSeoConfig).map(
    (entry) => ({
      url: entry.url,
      alternates: {
        languages: {
          en: entry.alternates.en,
          ar: entry.alternates.ar,
          tr: entry.alternates.tr,
        },
      },
    }),
  );
}

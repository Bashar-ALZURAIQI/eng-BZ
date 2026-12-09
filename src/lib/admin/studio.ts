import { z } from "zod";
import { validateAppearanceConfig } from "../design/appearance.ts";
import { validateSeoConfig } from "../seo/seo.ts";
import { isBrandImage, isSocialImage } from "../design/brand-assets.ts";

export const studios = ["appearance", "portrait", "seo"] as const;
export type Studio = (typeof studios)[number];
export type StudioValue = z.infer<ReturnType<typeof z.json>>;
export type StudioObject = { [key: string]: StudioValue };
export const studioVersion = z.object({
  id: z.uuid(),
  revision: z.number().int().positive(),
  status: z.enum(["draft", "published", "archived"]),
  config: z.json(),
  created_at: z.string(),
});
export const studioVersions = z.object({
  live: studioVersion,
  versions: z.array(studioVersion),
});

export function validateStudio(studio: Studio, config: unknown) {
  if (studio !== "seo") {
    const result = validateAppearanceConfig(config);
    if (!result.success) return result;
    if (
      Object.entries(result.data.brand).some(([key, value]) =>
        key === "socialImage" ? !isSocialImage(value) : !isBrandImage(value),
      )
    )
      return {
        success: false as const,
        issues: [{ path: "brand", message: "Choose an approved brand asset." }],
      };
    return result;
  }
  const result = validateSeoConfig(config);
  if (!result.success) return result;
  const forbidden = (path: string) =>
    path.startsWith("//") ||
    /(?:^|\/)(?:admin|owner|api|design(?:-[a-z-]+)?)(?:\/|$)/.test(path);
  const invalid =
    result.data.indexingPolicy.allowIndexing ||
    !isSocialImage(result.data.siteDefaults.socialImage) ||
    result.data.redirects.some(
      (redirect) =>
        !/^\/(?:en|ar|tr)(?:\/|$)/.test(redirect.sourcePath) ||
        !/^\/(?:en|ar|tr)(?:\/|$)/.test(redirect.targetPath) ||
        forbidden(redirect.sourcePath) ||
        forbidden(redirect.targetPath),
    ) ||
    result.data.routes.some(
      (route) => forbidden(route.path) || !isSocialImage(route.socialImage),
    );
  return invalid
    ? {
        success: false as const,
        issues: [
          {
            path: "indexingPolicy / redirects",
            message: "Keep indexing disabled and use public paths only.",
          },
        ],
      }
    : result;
}

export function asObject(value: StudioValue): StudioObject {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};
}

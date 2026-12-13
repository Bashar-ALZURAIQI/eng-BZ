import { z } from "zod";
import type { Locale } from "../locales.ts";
import defaultSeoJson from "./default-seo.json" with { type: "json" };

export const seoSchemaVersion = 1;

export const seoRouteKeys = [
  "home",
  "about",
  "projects",
  "research",
  "credentials",
  "journey",
  "contact",
] as const;

const httpsUrl = z.string().refine(
  (value) => {
    try {
      const parsed = new URL(value);
      return (
        parsed.protocol === "https:" &&
        !parsed.username &&
        !parsed.password &&
        parsed.hostname !== "example.invalid"
      );
    } catch {
      return false;
    }
  },
  { message: "Must be a valid HTTPS URL without embedded credentials." },
);

const verifiedDomainSchema = z
  .string()
  .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i)
  .refine(
    (domain) =>
      !domain.endsWith(".invalid") &&
      !domain.endsWith(".local") &&
      domain !== "localhost",
    { message: "Placeholder or local domains cannot be marked as verified." },
  );

const localAssetPath = z
  .string()
  .regex(/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]+(?:\.[a-z0-9]+)?$/);

const safeRoutePath = z
  .string()
  .regex(/^\/(?:[a-z0-9/_-]+)?$/)
  .refine(
    (path) =>
      !path.startsWith("//") &&
      !path.startsWith("/admin") &&
      !path.includes("/design"),
    { message: "Path must be a safe public route." },
  );

const localizedString = z.strictObject({
  en: z.string().trim().min(1).max(320),
  ar: z.string().trim().min(1).max(320),
  tr: z.string().trim().min(1).max(320),
});

const manualTranslationMeta = z.strictObject({
  origin: z.literal("owner_manual"),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(320),
});

export const seoRouteOverrideSchema = z.strictObject({
  route: z.enum(seoRouteKeys),
  path: z.union([z.literal(""), safeRoutePath]),
  indexable: z.boolean(),
  sitemapEligible: z.boolean(),
  socialImage: localAssetPath,
  translations: z.strictObject({
    en: manualTranslationMeta,
    ar: manualTranslationMeta,
    tr: manualTranslationMeta,
  }),
});

export const seoRedirectSchema = z
  .strictObject({
    sourcePath: safeRoutePath,
    targetPath: safeRoutePath,
    statusCode: z.union([z.literal(301), z.literal(308)]),
    active: z.boolean(),
  })
  .refine((entry) => entry.sourcePath !== entry.targetPath, {
    message: "Redirect source and target paths must differ.",
    path: ["targetPath"],
  });

export const seoConfigSchema = z
  .strictObject({
    schemaVersion: z.literal(seoSchemaVersion),
    baseline: z.literal("phase-04"),
    indexingPolicy: z.strictObject({
      allowIndexing: z.boolean(),
      environment: z.enum(["development", "preview", "staging", "production"]),
      verifiedDomain: verifiedDomainSchema.nullable(),
      searchConsoleVerified: z.boolean(),
      bingVerified: z.boolean(),
    }),
    identity: z.strictObject({
      brand: z.literal("eng.BZ"),
      canonicalNames: localizedString,
      roleLabel: localizedString,
      institution: localizedString,
      alternateSpellings: z
        .array(z.string().trim().min(2).max(120))
        .min(2)
        .max(24),
      sameAs: z.array(httpsUrl).max(12),
    }),
    siteDefaults: z.strictObject({
      titleTemplate: localizedString,
      defaultDescription: localizedString,
      socialImage: localAssetPath,
      twitterCard: z.literal("summary_large_image"),
    }),
    routes: z.array(seoRouteOverrideSchema).length(seoRouteKeys.length),
    redirects: z.array(seoRedirectSchema).max(200),
  })
  .superRefine((config, context) => {
    const seenRoutes = new Set<string>();
    config.routes.forEach((route, index) => {
      if (seenRoutes.has(route.route)) {
        context.addIssue({
          code: "custom",
          path: ["routes", index, "route"],
          message: "Each SEO route override may appear only once.",
        });
      }
      seenRoutes.add(route.route);
    });

    const seenSources = new Set<string>();
    config.redirects.forEach((redirect, index) => {
      if (seenSources.has(redirect.sourcePath)) {
        context.addIssue({
          code: "custom",
          path: ["redirects", index, "sourcePath"],
          message: "Redirect source paths must be unique.",
        });
      }
      seenSources.add(redirect.sourcePath);
    });

    if (config.indexingPolicy.allowIndexing) {
      if (config.indexingPolicy.environment !== "production") {
        context.addIssue({
          code: "custom",
          path: ["indexingPolicy", "allowIndexing"],
          message:
            "Search indexing cannot be enabled outside the production environment.",
        });
      }
      if (!config.indexingPolicy.verifiedDomain) {
        context.addIssue({
          code: "custom",
          path: ["indexingPolicy", "verifiedDomain"],
          message:
            "Search indexing requires an explicitly verified production domain.",
        });
      }
    }

    for (const [locale, label] of Object.entries(config.identity.roleLabel)) {
      if (/\bgraduated\b/i.test(label)) {
        context.addIssue({
          code: "custom",
          path: ["identity", "roleLabel", locale],
          message:
            "Role label must accurately reflect current Computer Engineering Student status.",
        });
      }
    }
  });

export type SeoConfig = z.infer<typeof seoConfigSchema>;
export type SeoRouteOverride = z.infer<typeof seoRouteOverrideSchema>;
export type SeoRedirect = z.infer<typeof seoRedirectSchema>;

export function formatSeoTitle(
  config: SeoConfig,
  locale: Locale,
  title: string,
) {
  const template = config.siteDefaults.titleTemplate[locale];
  return template.includes("{title}")
    ? template.replaceAll("{title}", () => title)
    : title + " | " + config.identity.brand;
}

export const defaultSeoConfig: SeoConfig =
  seoConfigSchema.parse(defaultSeoJson);

export type SeoValidationResult<T> =
  | { readonly success: true; readonly data: T }
  | {
      readonly success: false;
      readonly issues: readonly {
        readonly path: string;
        readonly message: string;
      }[];
    };

export function validateSeoConfig(
  value: unknown,
): SeoValidationResult<SeoConfig> {
  const result = seoConfigSchema.safeParse(value);
  if (result.success) return { success: true, data: result.data };
  return {
    success: false,
    issues: result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    })),
  };
}

/**
 * Production search indexing requires an explicit double lock:
 * 1) validated published SEO configuration with production + verified domain, and
 * 2) explicit runtime authorization (`ENG_BZ_ALLOW_INDEXING=true`).
 */
export function isIndexingEnabled(
  config: SeoConfig = defaultSeoConfig,
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return (
    config.indexingPolicy.allowIndexing === true &&
    config.indexingPolicy.environment === "production" &&
    config.indexingPolicy.verifiedDomain !== null &&
    env.ENG_BZ_ALLOW_INDEXING === "true" &&
    env.NODE_ENV === "production"
  );
}

export function resolveSiteOrigin(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const candidate = env.NEXT_PUBLIC_SITE_URL;
  if (!candidate) return "http://localhost:3000";
  try {
    const parsed = new URL(candidate);
    if (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      !parsed.username &&
      !parsed.password
    ) {
      return parsed.origin;
    }
  } catch {
    // Fall back to safe loopback origin when unset or malformed.
  }
  return "http://localhost:3000";
}

export type IndexableCandidate = {
  readonly status: string;
  readonly visibility: string;
  readonly localesComplete?: boolean;
};

/**
 * Enforces the privacy and publication gate for any SEO projection (sitemap,
 * structured data, feeds). Draft, archived, private, restricted, or incomplete
 * records are unconditionally excluded regardless of SEO flags.
 */
export function filterIndexableRecords<T extends IndexableCandidate>(
  records: readonly T[],
): readonly T[] {
  return records.filter(
    (record) =>
      record.status === "published" &&
      (record.visibility === "public_view_only" ||
        record.visibility === "public_download") &&
      record.localesComplete !== false,
  );
}

export type PublicSitemapEntry = {
  readonly url: string;
  readonly alternates: Readonly<Record<Locale | "x-default", string>>;
};

export function buildPublicSitemapEntries(
  origin: string,
  projects: readonly {
    readonly slug: string;
    readonly status?: string;
    readonly visibility?: string;
  }[],
  config: SeoConfig = defaultSeoConfig,
  options: { readonly includeWhenNoindex?: boolean } = {},
): readonly PublicSitemapEntry[] {
  if (!options.includeWhenNoindex && !isIndexingEnabled(config)) {
    return [];
  }
  const cleanOrigin = origin.replace(/\/+$/, "");
  const entries: PublicSitemapEntry[] = [];

  for (const route of config.routes) {
    if (!route.sitemapEligible) continue;
    if (!options.includeWhenNoindex && !route.indexable) continue;
    const alternates = {
      en: `${cleanOrigin}/en${route.path}`,
      ar: `${cleanOrigin}/ar${route.path}`,
      tr: `${cleanOrigin}/tr${route.path}`,
      "x-default": `${cleanOrigin}/en${route.path}`,
    } as const;
    for (const locale of ["en", "ar", "tr"] as const) {
      entries.push({ url: alternates[locale], alternates });
    }
  }

  for (const project of projects) {
    const status = project.status ?? "published";
    const visibility = project.visibility ?? "public_view_only";
    if (
      status !== "published" ||
      (visibility !== "public_view_only" && visibility !== "public_download")
    ) {
      continue;
    }
    const routePath = `/projects/${project.slug}`;
    const alternates = {
      en: `${cleanOrigin}/en${routePath}`,
      ar: `${cleanOrigin}/ar${routePath}`,
      tr: `${cleanOrigin}/tr${routePath}`,
      "x-default": `${cleanOrigin}/en${routePath}`,
    } as const;
    for (const locale of ["en", "ar", "tr"] as const) {
      entries.push({ url: alternates[locale], alternates });
    }
  }

  return entries;
}

export type SeoRevision = {
  readonly id: string;
  readonly revision: number;
  readonly status: "draft" | "published" | "archived";
  readonly schemaVersion: number;
  readonly config: SeoConfig;
};

export function assertSeoPublishable(
  revision: SeoRevision,
  currentPublishedRevisionId: string | null,
): void {
  if (revision.status !== "draft") {
    throw new Error("Only a draft SEO revision can be published.");
  }
  if (revision.schemaVersion !== seoSchemaVersion) {
    throw new Error("The SEO revision schema version is unsupported.");
  }
  if (revision.id === currentPublishedRevisionId) {
    throw new Error("This SEO revision is already live.");
  }
  const validation = validateSeoConfig(revision.config);
  if (!validation.success) {
    throw new Error(
      `The SEO revision is invalid: ${validation.issues
        .map((issue) => issue.path)
        .join(", ")}`,
    );
  }
}

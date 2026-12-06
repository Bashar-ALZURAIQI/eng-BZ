import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "../locales.ts";
import type { Database } from "./database.types.ts";

export const contentProviders = ["local", "supabase"] as const;
export type ContentProvider = (typeof contentProviders)[number];

export class ContentProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentProviderError";
  }
}

/**
 * Explicit content-provider selection. In production, unconfigured or invalid
 * providers throw instead of silently falling back to synthetic local fixtures.
 */
export function readContentProvider(
  source: Readonly<Record<string, string | undefined>> = process.env,
): ContentProvider {
  const raw = source.ENG_BZ_CONTENT_PROVIDER;
  if (!raw) {
    if (source.NODE_ENV === "production" && source.SUPABASE_URL) {
      return "supabase";
    }
    return "local";
  }
  if (raw === "local" || raw === "supabase") {
    return raw;
  }
  throw new ContentProviderError(
    `Unsupported ENG_BZ_CONTENT_PROVIDER value: ${raw}. Use "local" or "supabase".`,
  );
}

export type LocalizedGroup<
  Row extends { locale: Locale | null; id: string | null },
> = {
  readonly id: string;
  readonly translations: Readonly<Record<Locale, Row>>;
};

/**
 * Groups public view rows by canonical item ID and refuses incomplete items
 * that lack any of the three required manually authored locales (en, ar, tr).
 */
export function groupCompleteLocaleRows<
  Row extends { readonly id: string | null; readonly locale: Locale | null },
>(rows: readonly Row[]): readonly LocalizedGroup<Row>[] {
  const byId = new Map<string, Partial<Record<Locale, Row>>>();
  for (const row of rows) {
    if (!row.id || !row.locale) continue;
    const bucket = byId.get(row.id) ?? {};
    bucket[row.locale] = row;
    byId.set(row.id, bucket);
  }
  const complete: LocalizedGroup<Row>[] = [];
  for (const [id, translations] of byId.entries()) {
    if (translations.en && translations.ar && translations.tr) {
      complete.push({
        id,
        translations: {
          en: translations.en,
          ar: translations.ar,
          tr: translations.tr,
        },
      });
    }
  }
  return complete;
}

export type SupabasePublicContentReader = {
  listPublishedProjects(): Promise<
    readonly LocalizedGroup<
      Database["public"]["Views"]["public_projects"]["Row"]
    >[]
  >;
  listPublishedEducation(): Promise<
    readonly LocalizedGroup<
      Database["public"]["Views"]["public_education"]["Row"]
    >[]
  >;
  listPublishedResearch(): Promise<
    readonly LocalizedGroup<
      Database["public"]["Views"]["public_research"]["Row"]
    >[]
  >;
  listPublishedCredentials(): Promise<
    readonly LocalizedGroup<
      Database["public"]["Views"]["public_credentials"]["Row"]
    >[]
  >;
  listPublishedJourney(): Promise<
    readonly LocalizedGroup<
      Database["public"]["Views"]["public_journey"]["Row"]
    >[]
  >;
  listSitemapEntries(): Promise<
    readonly Database["public"]["Views"]["public_sitemap_entries"]["Row"][]
  >;
};

/**
 * Browser-safe / RLS-bound public projection reader. Throws loudly on database
 * errors so failed Supabase queries never silently fall back to synthetic data.
 */
export function createSupabasePublicReader(
  client: SupabaseClient<Database>,
): SupabasePublicContentReader {
  return {
    async listPublishedProjects() {
      const { data, error } = await client
        .from("public_projects")
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) {
        throw new ContentProviderError(
          `Failed to load public_projects: ${error.message}`,
        );
      }
      return groupCompleteLocaleRows(data ?? []);
    },
    async listPublishedEducation() {
      const { data, error } = await client
        .from("public_education")
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) {
        throw new ContentProviderError(
          `Failed to load public_education: ${error.message}`,
        );
      }
      return groupCompleteLocaleRows(data ?? []);
    },
    async listPublishedResearch() {
      const { data, error } = await client
        .from("public_research")
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) {
        throw new ContentProviderError(
          `Failed to load public_research: ${error.message}`,
        );
      }
      return groupCompleteLocaleRows(data ?? []);
    },
    async listPublishedCredentials() {
      const { data, error } = await client
        .from("public_credentials")
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) {
        throw new ContentProviderError(
          `Failed to load public_credentials: ${error.message}`,
        );
      }
      return groupCompleteLocaleRows(data ?? []);
    },
    async listPublishedJourney() {
      const { data, error } = await client
        .from("public_journey")
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) {
        throw new ContentProviderError(
          `Failed to load public_journey: ${error.message}`,
        );
      }
      return groupCompleteLocaleRows(data ?? []);
    },
    async listSitemapEntries() {
      const { data, error } = await client
        .from("public_sitemap_entries")
        .select("*");
      if (error) {
        throw new ContentProviderError(
          `Failed to load public_sitemap_entries: ${error.message}`,
        );
      }
      return data ?? [];
    },
  };
}

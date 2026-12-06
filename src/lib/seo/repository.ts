import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../supabase/database.types.ts";
import { seoSchemaVersion, validateSeoConfig, type SeoConfig } from "./seo.ts";

export type PublishedSeo = {
  readonly revisionId: string;
  readonly schemaVersion: number;
  readonly config: SeoConfig;
  readonly publishedAt: string;
};

export type SeoRow = {
  readonly revision_id: string | null;
  readonly schema_version: number | null;
  readonly config: unknown;
  readonly published_at: string | null;
};

export class SeoContractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SeoContractError";
  }
}

/**
 * Validates the published SEO row before metadata or indexing policy can use it.
 * Fails loudly on invalid or unsupported payloads instead of relaxing gates.
 */
export function parsePublishedSeo(row: SeoRow): PublishedSeo {
  if (!row.revision_id || row.schema_version === null || !row.published_at) {
    throw new SeoContractError(
      "The published SEO row is missing its revision metadata.",
    );
  }
  if (row.schema_version !== seoSchemaVersion) {
    throw new SeoContractError(
      `SEO revision ${row.revision_id} uses unsupported schema version ${row.schema_version}.`,
    );
  }
  const validation = validateSeoConfig(row.config);
  if (!validation.success) {
    throw new SeoContractError(
      `SEO revision ${row.revision_id} is invalid: ${validation.issues
        .map((issue) => `${issue.path || "config"}: ${issue.message}`)
        .join("; ")}`,
    );
  }
  if (validation.data.schemaVersion !== row.schema_version) {
    throw new SeoContractError(
      `SEO revision ${row.revision_id} declares an inconsistent schema version.`,
    );
  }
  return {
    revisionId: row.revision_id,
    schemaVersion: row.schema_version,
    config: validation.data,
    publishedAt: row.published_at,
  };
}

/**
 * Loads the single live SEO revision through the public projection.
 */
export async function fetchPublishedSeo(
  client: SupabaseClient<Database>,
): Promise<PublishedSeo> {
  const { data, error } = await client
    .from("public_seo")
    .select("revision_id, schema_version, config, published_at")
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new SeoContractError(
      `The published SEO configuration could not be loaded: ${error.message}`,
    );
  }
  if (!data) {
    throw new SeoContractError("No published SEO revision is available.");
  }
  return parsePublishedSeo(data);
}

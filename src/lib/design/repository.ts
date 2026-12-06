import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../supabase/database.types.ts";
import {
  appearanceSchemaVersion,
  validateAppearanceConfig,
  type AppearanceConfig,
} from "./appearance.ts";

export type PublishedAppearance = {
  readonly revisionId: string;
  readonly schemaVersion: number;
  readonly config: AppearanceConfig;
  readonly publishedAt: string;
};

export type AppearanceRow = {
  readonly revision_id: string | null;
  readonly schema_version: number | null;
  readonly config: unknown;
  readonly published_at: string | null;
};

export class AppearanceContractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppearanceContractError";
  }
}

/**
 * Validates a published row before it can affect rendering. Invalid remote
 * data fails loudly; it never degrades to unvalidated CSS or a silent default.
 */
export function parsePublishedAppearance(
  row: AppearanceRow,
): PublishedAppearance {
  if (!row.revision_id || row.schema_version === null || !row.published_at) {
    throw new AppearanceContractError(
      "The published appearance row is missing its revision metadata.",
    );
  }
  if (row.schema_version !== appearanceSchemaVersion) {
    throw new AppearanceContractError(
      `Appearance revision ${row.revision_id} uses unsupported schema version ${row.schema_version}.`,
    );
  }
  const validation = validateAppearanceConfig(row.config);
  if (!validation.success) {
    throw new AppearanceContractError(
      `Appearance revision ${row.revision_id} is invalid: ${validation.issues
        .map((issue) => `${issue.path || "config"}: ${issue.message}`)
        .join("; ")}`,
    );
  }
  if (validation.data.schemaVersion !== row.schema_version) {
    throw new AppearanceContractError(
      `Appearance revision ${row.revision_id} declares an inconsistent schema version.`,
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
 * Loads the single live appearance revision through the public projection.
 * Requires an explicitly configured client; there is no local fallback.
 */
export async function fetchPublishedAppearance(
  client: SupabaseClient<Database>,
): Promise<PublishedAppearance> {
  const { data, error } = await client
    .from("public_appearance")
    .select("revision_id, schema_version, config, published_at")
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new AppearanceContractError(
      `The published appearance could not be loaded: ${error.message}`,
    );
  }
  if (!data) {
    throw new AppearanceContractError(
      "No published appearance revision is available.",
    );
  }
  return parsePublishedAppearance(data);
}

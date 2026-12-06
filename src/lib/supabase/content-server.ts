import "server-only";

import { contentRepository } from "../content/repository";
import {
  createSupabasePublicReader,
  readContentProvider,
  type SupabasePublicContentReader,
} from "./content-adapter";
import { createPublicSupabaseClient } from "./server";

export type ResolvedServerContentSource =
  | { readonly provider: "local"; readonly local: typeof contentRepository }
  | {
      readonly provider: "supabase";
      readonly remote: SupabasePublicContentReader;
    };

/**
 * Server-only content provider resolver. Refuses silent fallback when
 * `supabase` is explicitly selected without valid configuration.
 */
export function resolveServerContentSource(): ResolvedServerContentSource {
  const provider = readContentProvider();
  if (provider === "local") {
    return { provider: "local", local: contentRepository };
  }
  const client = createPublicSupabaseClient();
  return {
    provider: "supabase",
    remote: createSupabasePublicReader(client),
  };
}

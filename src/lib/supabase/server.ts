import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types.ts";
import { requireSupabaseEnvironment } from "./environment.ts";
import { readOwnerEnvironment } from "../owner/environment.ts";

/**
 * Creates a read-only public client bound to the anonymous key and RLS.
 * It throws when the isolated project is not configured instead of falling
 * back to synthetic content or a privileged key.
 */
export function createPublicSupabaseClient(options?: {
  accessToken?: string;
  mediaGrant?: string;
}): SupabaseClient<Database> {
  const isolatedLocal =
    process.env.ENG_BZ_AUTH_LOCAL === "true" ? readOwnerEnvironment() : null;
  const environment = isolatedLocal ?? requireSupabaseEnvironment();
  return createClient<Database>(environment.url, environment.anonKey, {
    ...(options?.accessToken
      ? { accessToken: async () => options.accessToken ?? null }
      : {}),
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        "X-Client-Info": "eng-bz-foundation",
        ...(options?.mediaGrant
          ? { "X-Eng-BZ-Media-Grant": options.mediaGrant }
          : {}),
      },
      fetch: (input, options) =>
        fetch(input, { ...options, cache: "no-store", redirect: "error" }),
    },
  });
}

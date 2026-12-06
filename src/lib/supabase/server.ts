import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types.ts";
import { requireSupabaseEnvironment } from "./environment.ts";

/**
 * Creates a read-only public client bound to the anonymous key and RLS.
 * It throws when the isolated project is not configured instead of falling
 * back to synthetic content or a privileged key.
 */
export function createPublicSupabaseClient(): SupabaseClient<Database> {
  const environment = requireSupabaseEnvironment();
  return createClient<Database>(environment.url, environment.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: { "X-Client-Info": "eng-bz-foundation" },
    },
  });
}

import { z } from "zod";

/**
 * Strict server environment contract for the isolated Supabase project.
 *
 * Only the public (anon/publishable) key is read by this application. Secret
 * or service-role keys must never be present in this runtime environment.
 */
const httpsUrl = z.string().refine(
  (value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  },
  { message: "Must be an absolute https URL." },
);

function isPublicApiKey(value: string): boolean {
  if (value.startsWith("sb_secret_")) return false;
  const parts = value.split(".");
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(
        Buffer.from(parts[1], "base64url").toString("utf8"),
      ) as { role?: unknown };
      if (payload.role !== undefined && payload.role !== "anon") return false;
    } catch {
      return false;
    }
  }
  return !value.toLowerCase().includes("service_role");
}

const anonKey = z.string().min(20).max(8192).refine(isPublicApiKey, {
  message: "A public anon/publishable key is required, never a secret key.",
});

export const supabaseEnvironmentSchema = z.strictObject({
  SUPABASE_URL: httpsUrl,
  SUPABASE_ANON_KEY: anonKey,
});

export type SupabaseEnvironment = {
  readonly url: string;
  readonly anonKey: string;
};

export type SupabaseEnvironmentResult =
  | { readonly configured: true; readonly environment: SupabaseEnvironment }
  | {
      readonly configured: false;
      readonly issues: readonly {
        readonly variable: string;
        readonly message: string;
      }[];
    };

export class SupabaseConfigurationError extends Error {
  readonly variables: readonly string[];

  constructor(variables: readonly string[]) {
    super(
      `Supabase is not configured. Set ${variables.join(", ")} with the public project values.`,
    );
    this.name = "SupabaseConfigurationError";
    this.variables = variables;
  }
}

/**
 * Reads only the explicit server variables. It never falls back to synthetic
 * credentials: callers receive an unconfigured result and must decide.
 */
export function readSupabaseEnvironment(
  source: Readonly<Record<string, string | undefined>> = process.env,
): SupabaseEnvironmentResult {
  const parsed = supabaseEnvironmentSchema.safeParse({
    SUPABASE_URL: source.SUPABASE_URL,
    SUPABASE_ANON_KEY: source.SUPABASE_ANON_KEY,
  });
  if (!parsed.success) {
    return {
      configured: false,
      issues: parsed.error.issues.map((issue) => ({
        variable: String(issue.path[0] ?? "SUPABASE_URL"),
        message: issue.message,
      })),
    };
  }
  return {
    configured: true,
    environment: {
      url: parsed.data.SUPABASE_URL,
      anonKey: parsed.data.SUPABASE_ANON_KEY,
    },
  };
}

export function requireSupabaseEnvironment(
  source: Readonly<Record<string, string | undefined>> = process.env,
): SupabaseEnvironment {
  const result = readSupabaseEnvironment(source);
  if (result.configured) return result.environment;
  throw new SupabaseConfigurationError([
    ...new Set(result.issues.map((issue) => issue.variable)),
  ]);
}

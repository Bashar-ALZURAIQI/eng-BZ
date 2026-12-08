import { z } from "zod";

/**
 * Strict server environment contract for the isolated Supabase project.
 *
 * Only the public (anon/publishable) key is read by this application. Secret
 * or service-role keys must never be present in this runtime environment.
 */
const hostedProjectUrl = z
  .string()
  .regex(/^https:\/\/[a-z0-9]{20}\.supabase\.co\/?$/, {
    message: "Must be the HTTPS origin of the approved Supabase project.",
  });

function isPublicApiKey(value: string): boolean {
  if (/^sb_publishable_[a-zA-Z0-9_-]+$/.test(value)) return true;
  const parts = value.split(".");
  if (
    parts.length !== 3 ||
    parts.some((part) => !/^[a-zA-Z0-9_-]+$/.test(part))
  ) {
    return false;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8"),
    ) as { role?: unknown } | null;
    return payload?.role === "anon";
  } catch {
    return false;
  }
}

export const supabasePublicKey = z
  .string()
  .min(20)
  .max(8192)
  .refine(isPublicApiKey, {
    message: "A public anon/publishable key is required, never a secret key.",
  });

export const supabaseEnvironmentSchema = z
  .strictObject({
    SUPABASE_URL: hostedProjectUrl,
    SUPABASE_PROJECT_REF: z.string().regex(/^[a-z0-9]{20}$/, {
      message: "Must be the owner-verified project reference.",
    }),
    SUPABASE_ANON_KEY: supabasePublicKey,
  })
  .refine(
    ({ SUPABASE_URL, SUPABASE_PROJECT_REF }) =>
      SUPABASE_URL.replace(/\/$/, "") ===
      `https://${SUPABASE_PROJECT_REF}.supabase.co`,
    {
      path: ["SUPABASE_URL"],
      message: "The Supabase origin must match the verified project reference.",
    },
  );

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
    SUPABASE_PROJECT_REF: source.SUPABASE_PROJECT_REF,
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

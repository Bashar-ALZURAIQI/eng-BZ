import {
  readSupabaseEnvironment,
  supabasePublicKey,
} from "../supabase/environment.ts";
import { ownerCookie } from "./policy.ts";

export type OwnerEnvironment = {
  readonly url: string;
  readonly anonKey: string;
  readonly origin: string;
  readonly secure: boolean;
  readonly cookieName: string;
};

export function readOwnerEnvironment(
  source: Readonly<Record<string, string | undefined>> = process.env,
): OwnerEnvironment | null {
  if (source.ENG_BZ_OWNER_AUTH_ENABLED !== "true") return null;
  let origin: URL;
  try {
    origin = new URL(source.ENG_BZ_AUTH_ORIGIN ?? "");
  } catch {
    return null;
  }
  if (origin.origin !== source.ENG_BZ_AUTH_ORIGIN) return null;

  // The test runtime supports loopback only, including when testing a production build.
  if (source.ENG_BZ_AUTH_LOCAL === "true") {
    if (origin.protocol !== "http:" || origin.hostname !== "127.0.0.1") {
      return null;
    }
    const isolatedCookie = source.ENG_BZ_AUTH_ISOLATE_LOCAL_COOKIE === "true";
    if (isolatedCookie && !origin.port) return null;
    const endpoint = source.ENG_BZ_LOCAL_SUPABASE_URL ?? "";
    let url: URL;
    try {
      url = new URL(endpoint);
    } catch {
      return null;
    }
    if (
      url.origin !== endpoint ||
      url.hostname !== "127.0.0.1" ||
      url.protocol !== "http:" ||
      !url.port
    )
      return null;
    const localKey = supabasePublicKey.safeParse(
      source.ENG_BZ_LOCAL_SUPABASE_ANON_KEY,
    );
    return localKey.success
      ? {
          url: url.origin,
          anonKey: localKey.data,
          origin: origin.origin,
          secure: false,
          cookieName: isolatedCookie
            ? `${ownerCookie}-local-${origin.port}`
            : ownerCookie,
        }
      : null;
  }

  const approvedRef = "dmzpwdivmcpdujscsnow";
  if (
    origin.protocol !== "https:" ||
    source.SUPABASE_PROJECT_REF !== approvedRef
  ) {
    return null;
  }
  const hosted = readSupabaseEnvironment(source);
  return hosted.configured
    ? {
        ...hosted.environment,
        origin: origin.origin,
        secure: true,
        cookieName: ownerCookie,
      }
    : null;
}

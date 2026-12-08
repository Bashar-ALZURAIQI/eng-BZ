import "server-only";

import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import type { Database } from "../supabase/database.types";
import type { OwnerEnvironment } from "./environment";
import { ownerCookie } from "./policy";

export function createOwnerClient(
  environment: OwnerEnvironment,
  store: Pick<CookieMethodsServer, "getAll" | "setAll">,
) {
  return createServerClient<Database>(environment.url, environment.anonKey, {
    cookies: { ...store, encode: "tokens-only" },
    cookieOptions: {
      name: ownerCookie,
      httpOnly: true,
      secure: environment.secure,
      sameSite: "lax",
      path: "/",
    },
    global: {
      fetch: (input, options) =>
        fetch(input, { ...options, cache: "no-store", redirect: "error" }),
    },
  });
}

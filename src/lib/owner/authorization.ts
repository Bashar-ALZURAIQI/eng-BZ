import "server-only";

import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { createOwnerClient } from "./client";
import { readOwnerEnvironment } from "./environment";
import { hasOwnerCookie, trustedMutation } from "./policy";

export type OwnerStatus =
  "unavailable" | "anonymous" | "expired" | "denied" | "aal1" | "aal2";
type OwnerClient = ReturnType<typeof createOwnerClient>;

async function openOwnerClient(writable: boolean) {
  const environment = readOwnerEnvironment();
  if (!environment) return null;
  const requestHeaders = await headers();
  if (writable && !trustedMutation(requestHeaders, environment.origin))
    return null;
  const cookieStore = await cookies();
  const status =
    hasOwnerCookie(cookieStore.getAll(), environment.cookieName) ||
    requestHeaders.get("x-eng-bz-owner-session") === "1";
  const client = createOwnerClient(environment, {
    getAll: () => cookieStore.getAll(),
    setAll: writable
      ? (cookies) => {
          for (const { name, value, options } of cookies)
            cookieStore.set(name, value, options);
        }
      : undefined,
  });
  return { client, hadCookie: status };
}

export async function verifyOwner(
  client: OwnerClient,
  hadCookie = true,
): Promise<OwnerStatus> {
  if (!hadCookie) return "anonymous";
  try {
    // getUser makes a request to Auth. Session data in the cookie is never an authorization result.
    const { data, error } = await client.auth.getUser();
    if (error || !data.user)
      return error?.status === 0 || (error?.status ?? 0) >= 500
        ? "unavailable"
        : "expired";
    const security = await client.rpc("owner_security_context");
    if (security.error) return "unavailable";
    return security.data === "aal1" || security.data === "aal2"
      ? security.data
      : "denied";
  } catch {
    return "unavailable";
  }
}

export async function readOwnerAccess() {
  const session = await openOwnerClient(false);
  if (!session) return { status: "unavailable" } as const;
  const status = await verifyOwner(session.client, session.hadCookie);
  return { status, client: session.client };
}

// Use before all future owner mutations. Only return a client at the requested assurance.
export async function ownerMutation(assurance: "aal1" | "aal2") {
  const session = await openOwnerClient(true);
  if (!session) return null;
  const status = await verifyOwner(session.client, session.hadCookie);
  return status === "aal2" || (assurance === "aal1" && status === "aal1")
    ? { client: session.client, status }
    : null;
}

export async function ownerSignInClient() {
  return (await openOwnerClient(true))?.client;
}

// The temporary session verifies the password even when the project's
// current-password option is off. It never replaces the browser AAL2 session.
export async function confirmCurrentPassword(
  client: OwnerClient,
  candidate: string,
) {
  const environment = readOwnerEnvironment();
  if (!environment) return false;
  const { data, error } = await client.auth.getUser();
  if (error || !data.user?.email) return false;
  const verifier = createClient(environment.url, environment.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, options) =>
        fetch(input, { ...options, cache: "no-store", redirect: "error" }),
    },
  });
  const result = await verifier.auth.signInWithPassword({
    email: data.user.email,
    password: candidate,
  });
  if (result.error || !result.data.session) return false;
  const revoked = await verifier.auth.signOut({ scope: "local" });
  return !revoked.error && result.data.user?.id === data.user.id;
}

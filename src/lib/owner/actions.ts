"use server";

import { redirect } from "next/navigation";
import { isLocale, type Locale } from "../locales";
import {
  confirmCurrentPassword,
  ownerMutation,
  ownerSignInClient,
  verifyOwner,
} from "./authorization";
import {
  factorChallenge,
  ownerPath,
  passwordChange,
  signInInput,
} from "./policy";

export type Outcome = {
  readonly message?:
    | "invalid"
    | "signInFailed"
    | "unavailable"
    | "verifyFailed"
    | "blocked"
    | "saved"
    | "revoked"
    | "limited";
  readonly enrollment?: {
    readonly id: string;
    readonly image: string;
    readonly manualKey: string;
  };
};

function authFailure(error: { status?: number } | null): Outcome["message"] {
  if (error?.status === 429) return "limited";
  if (error && (!error.status || error.status >= 500)) return "unavailable";
  return "signInFailed";
}

export async function signIn(
  locale: Locale,
  _previous: Outcome,
  fields: FormData,
): Promise<Outcome> {
  if (!isLocale(locale)) return { message: "blocked" };
  const input = signInInput.safeParse({
    email: fields.get("email"),
    password: fields.get("password"),
  });
  if (!input.success) return { message: "invalid" };
  const client = await ownerSignInClient();
  if (!client) return { message: "unavailable" };
  const result = await client.auth
    .signInWithPassword(input.data)
    .catch(() => null);
  if (!result) return { message: "unavailable" };
  if (result.error) {
    // Credentials, submitted identity and provider diagnostics are excluded from app logs.
    console.info("owner.sign_in_rejected");
    return { message: authFailure(result.error) };
  }
  const status = await verifyOwner(client);
  if (status === "aal1" || status === "aal2")
    redirect(ownerPath(locale, status === "aal1" ? "mfa" : "admin"));
  await client.auth.signOut({ scope: "local" }).catch(() => undefined);
  console.info("owner.authorization_denied");
  return { message: status === "unavailable" ? "unavailable" : "signInFailed" };
}

export async function enrollFactor(
  locale: Locale,
  fields: FormData,
): Promise<Outcome> {
  if (!isLocale(locale)) return { message: "blocked" };
  const access = await ownerMutation("aal1");
  if (!access) return { message: "blocked" };
  const { client, status } = access;
  const factors = await client.auth.mfa.listFactors();
  if (factors.error) return { message: "unavailable" };
  if (factors.data.totp.length >= 2) return { message: "blocked" };
  if (factors.data.totp.length > 0) {
    const fresh = factorChallenge.safeParse({
      factorId: fields.get("factorId"),
      code: fields.get("code"),
    });
    if (
      status !== "aal2" ||
      !fresh.success ||
      !factors.data.totp.some(({ id }) => id === fresh.data.factorId)
    ) {
      return { message: "blocked" };
    }
    const verified = await client.auth.mfa.challengeAndVerify(fresh.data);
    if (verified.error) return { message: "verifyFailed" };
  }
  // Supabase does not return previous setup secrets. Replace abandoned, unverified TOTP entries.
  for (const factor of factors.data.all) {
    if (factor.factor_type === "totp" && factor.status === "unverified") {
      const removed = await client.auth.mfa.unenroll({ factorId: factor.id });
      if (removed.error) return { message: "unavailable" };
    }
  }
  const result = await client.auth.mfa.enroll({
    factorType: "totp",
    issuer: "eng.BZ",
    friendlyName: `eng.BZ ${factors.data.totp.length === 0 ? "primary" : "backup"} ${crypto.randomUUID().slice(0, 8)}`,
  });
  if (result.error)
    return { message: result.error.status === 429 ? "limited" : "unavailable" };
  const { id, totp } = result.data;
  const prefix = "data:image/svg+xml;utf-8,";
  if (
    !totp.qr_code.startsWith(prefix) ||
    totp.qr_code.length > 2 * 1024 * 1024 ||
    !/^[A-Z2-7]{16,128}$/i.test(totp.secret)
  ) {
    return { message: "unavailable" };
  }
  return {
    enrollment: {
      id,
      manualKey: totp.secret,
      image: `data:image/svg+xml;base64,${Buffer.from(totp.qr_code.slice(prefix.length), "utf8").toString("base64")}`,
    },
  };
}

export async function verifyFactor(
  locale: Locale,
  _previous: Outcome,
  fields: FormData,
): Promise<Outcome> {
  if (!isLocale(locale)) return { message: "blocked" };
  const challenge = factorChallenge.safeParse({
    factorId: fields.get("factorId"),
    code: fields.get("code"),
  });
  if (!challenge.success) return { message: "invalid" };
  const access = await ownerMutation("aal1");
  if (!access) return { message: "blocked" };
  const { client, status } = access;
  const factors = await client.auth.mfa.listFactors();
  if (factors.error) return { message: "unavailable" };
  const factor = factors.data.all.find(
    ({ id, factor_type }) =>
      id === challenge.data.factorId && factor_type === "totp",
  );
  if (
    !factor ||
    (factor.status === "unverified" &&
      factors.data.totp.length > 0 &&
      status !== "aal2")
  ) {
    return { message: "blocked" };
  }
  const verified = await client.auth.mfa.challengeAndVerify(challenge.data);
  if (verified.error)
    return {
      message: verified.error.status === 429 ? "limited" : "verifyFailed",
    };
  if ((await verifyOwner(client)) !== "aal2") return { message: "blocked" };
  redirect(
    `${ownerPath(locale, status === "aal2" ? "security" : "admin")}?notice=verified`,
  );
}

export async function signOut(locale: Locale): Promise<Outcome> {
  if (!isLocale(locale)) return { message: "blocked" };
  const client = await ownerSignInClient();
  if (!client) return { message: "blocked" };
  const result = await client.auth
    .signOut({ scope: "local" })
    .catch(() => null);
  if (!result || result.error) return { message: "unavailable" };
  redirect(ownerPath(locale, "signIn"));
}

export async function changeSecurity(
  locale: Locale,
  _previous: Outcome,
  fields: FormData,
): Promise<Outcome> {
  if (!isLocale(locale)) return { message: "blocked" };
  const operation = fields.get("operation");
  if (
    operation !== "password" &&
    operation !== "remove" &&
    operation !== "others" &&
    operation !== "global"
  )
    return { message: "invalid" };
  const input = { factorId: fields.get("factorId"), code: fields.get("code") };
  const challenge = factorChallenge.safeParse(input);
  if (!challenge.success) return { message: "invalid" };
  const password =
    operation === "password"
      ? passwordChange.safeParse({
          ...input,
          currentPassword: fields.get("currentPassword"),
          password: fields.get("password"),
          confirmation: fields.get("confirmation"),
        })
      : null;
  if (password && !password.success) return { message: "invalid" };

  const access = await ownerMutation("aal2");
  if (!access) return { message: "blocked" };
  const { client } = access;
  const factors = await client.auth.mfa.listFactors();
  if (factors.error) return { message: "unavailable" };
  if (!factors.data.totp.some(({ id }) => id === challenge.data.factorId))
    return { message: "blocked" };

  const target = fields.get("target");
  const [primary, ...backups] = factors.data.totp.toSorted(
    (left, right) =>
      left.created_at.localeCompare(right.created_at) ||
      left.id.localeCompare(right.id),
  );
  if (
    operation === "remove" &&
    (challenge.data.factorId !== primary?.id ||
      !backups.some(({ id }) => id === target))
  )
    return { message: "blocked" };
  const fresh = await client.auth.mfa.challengeAndVerify(challenge.data);
  if (fresh.error)
    return { message: fresh.error.status === 429 ? "limited" : "verifyFailed" };
  if ((await verifyOwner(client)) !== "aal2") return { message: "blocked" };

  if (operation === "remove" && typeof target === "string") {
    const result = await client.auth.mfa.unenroll({ factorId: target });
    if (result.error) return { message: "unavailable" };
    redirect(`${ownerPath(locale, "security")}?notice=changed`);
  }
  if (password?.success) {
    const { currentPassword: current, password: next } = password.data;
    if (!(await confirmCurrentPassword(client, current).catch(() => false)))
      return { message: "verifyFailed" };
    if ((await verifyOwner(client)) !== "aal2") return { message: "blocked" };
    const result = await client.auth.updateUser({
      current_password: current,
      password: next,
    });
    if (result.error) return { message: "verifyFailed" };
    redirect(`${ownerPath(locale, "security")}?notice=changed`);
  }
  if (operation === "others" || operation === "global") {
    const result = await client.auth.signOut({ scope: operation });
    if (result.error) return { message: "unavailable" };
    if (operation === "global") redirect(ownerPath(locale, "signIn"));
    redirect(`${ownerPath(locale, "security")}?notice=revoked`);
  }
  return { message: "invalid" };
}

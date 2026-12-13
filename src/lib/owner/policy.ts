import { z } from "zod";
import type { Locale } from "../locales";

export const ownerCookie = "eng-bz-owner-auth";
export const privateCache = "private, no-store, max-age=0, must-revalidate";

const ownerSegments = {
  home: "",
  signIn: "/sign-in",
  mfa: "/mfa",
  recovery: "/recovery",
  admin: "/admin",
  security: "/admin/security",
} as const;

export function ownerPath(locale: Locale, page: keyof typeof ownerSegments) {
  return `/${locale}/owner${ownerSegments[page]}`;
}

export function trustedMutation(headers: Headers, origin: string) {
  const site = headers.get("sec-fetch-site");
  return headers.get("origin") === origin && (!site || site === "same-origin");
}

export function hasOwnerCookie(
  cookies: { name: string }[],
  cookieName = ownerCookie,
) {
  return cookies.some(
    ({ name }) => name === cookieName || name.startsWith(`${cookieName}.`),
  );
}

const credential = z.string().min(1).max(256);
export const signInInput = z.object({
  email: z.email().max(254),
  password: credential,
});
export const factorChallenge = z.object({
  factorId: z.uuid(),
  code: z.string().regex(/^[0-9]{6}$/),
});
export const passwordChange = factorChallenge
  .extend({
    currentPassword: credential,
    password: credential.min(14),
    confirmation: credential,
  })
  .refine(
    ({ password, confirmation, currentPassword }) =>
      password === confirmation && password !== currentPassword,
  );

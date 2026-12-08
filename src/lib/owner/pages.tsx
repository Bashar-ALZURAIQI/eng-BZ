import "server-only";

import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { isLocale, type Locale } from "../locales";
import { readOwnerAccess, type OwnerStatus } from "./authorization";
import { ownerCopy } from "./copy";
import { ownerPath } from "./policy";

export type OwnerPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string | string[] }>;
};

export async function ownerLocale(params: OwnerPageProps["params"]) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return locale;
}

export async function requireOwnerPage(
  locale: Locale,
  minimum: "aal1" | "aal2",
) {
  const access = await readOwnerAccess();
  if (
    access.status === "aal2" ||
    (access.status === "aal1" && minimum === "aal1")
  )
    return access;
  if (access.status === "aal1") redirect(ownerPath(locale, "mfa"));
  redirect(ownerPath(locale, "signIn"));
}

export function accessMessage(status: OwnerStatus) {
  return status === "denied" || status === "unavailable" || status === "expired"
    ? status
    : null;
}

export function OwnerSurface({
  locale,
  title,
  lead,
  wide = false,
  children,
}: {
  locale: Locale;
  title: string;
  lead: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <main
      id="main"
      className={`owner-surface shell${wide ? " owner-surface--wide" : ""}`}
    >
      <header>
        <p className="ui-eyebrow">{ownerCopy[locale].area}</p>
        <h1 className="ui-heading ui-heading--1">{title}</h1>
        <p>{lead}</p>
      </header>
      {children}
    </main>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { isLocale, locales } from "../../lib/locales";
import { messages } from "../../lib/messages";
import { site } from "../../lib/site";
import "../globals.css";

type Route = { params: Promise<{ locale: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(locales).map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Route): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return {
    title: `${messages[locale].name} | ${site.brand}`,
    description: messages[locale].summary,
    robots: { index: false, follow: false },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: Route & { children: ReactNode }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <html lang={locale} dir={locales[locale].direction}>
      <body>{children}</body>
    </html>
  );
}

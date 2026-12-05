import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { DocumentShell } from "../../components/document-shell";
import { ReviewChromeGate } from "../../components/design-review/review-chrome-gate";
import { RouteMotion } from "../../components/motion/route-motion";
import { SiteFooter } from "../../components/site-footer";
import { SiteHeader } from "../../components/site-header";
import { pageMetadata } from "../../lib/content/metadata";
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
    ...pageMetadata(
      messages[locale].name,
      messages[locale].summary,
      locale,
      "",
    ),
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
    ),
    icons: {
      icon: [
        { url: "/brand/favicon.svg", type: "image/svg+xml", sizes: "any" },
        { url: "/brand-icons/192", type: "image/png", sizes: "192x192" },
        { url: "/brand-icons/512", type: "image/png", sizes: "512x512" },
      ],
      apple: { url: "/brand-icons/180", type: "image/png", sizes: "180x180" },
    },
    openGraph: {
      type: "website",
      images: [
        {
          url: "/social-preview",
          width: 1200,
          height: 630,
          alt: `${messages.en.name} · ${site.brand}`,
        },
      ],
    },
    twitter: { card: "summary_large_image", images: ["/social-preview"] },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: Route & { children: ReactNode }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <DocumentShell locale={locale}>
      <a className="skip-link" href="#main">
        {messages[locale].skip}
      </a>
      <ReviewChromeGate>
        <SiteHeader locale={locale} copy={messages[locale]} />
      </ReviewChromeGate>
      <RouteMotion>{children}</RouteMotion>
      <ReviewChromeGate>
        <SiteFooter locale={locale} />
      </ReviewChromeGate>
    </DocumentShell>
  );
}

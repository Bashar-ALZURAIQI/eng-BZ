import { locales, type Locale } from "../locales.ts";

export type Visibility =
  "private" | "restricted" | "public-view-only" | "public-download";
export type PublicationStatus = "draft" | "published" | "archived";

export type LanguageVersion<Fields> = {
  readonly origin: "owner-manual";
  readonly revision: number;
  readonly fields: Partial<Fields>;
  readonly review?: {
    readonly decision: "approved";
    readonly revision: number;
  };
};

export type CanonicalRecord<Shared, Fields> = {
  readonly id: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly shared: Readonly<Shared>;
  readonly translations: Readonly<
    Partial<Record<Locale, LanguageVersion<Fields>>>
  >;
};

/**
 * Gate the entire editorial record before any locale, SEO route, or client
 * payload can receive its fields. Editing a version requires a fresh review.
 */
export function approvedTranslations<Shared, Fields>(
  record: CanonicalRecord<Shared, Fields>,
  isComplete: (fields: Partial<Fields>) => fields is Fields,
): Readonly<Record<Locale, Fields>> | undefined {
  if (
    record.status !== "published" ||
    (record.visibility !== "public-view-only" &&
      record.visibility !== "public-download")
  )
    return undefined;

  const versions = {} as Record<Locale, Fields>;
  for (const locale of Object.keys(locales) as Locale[]) {
    const version = Object.hasOwn(record.translations, locale)
      ? record.translations[locale]
      : undefined;
    if (
      !version ||
      version.origin !== "owner-manual" ||
      !Number.isSafeInteger(version.revision) ||
      version.revision < 1 ||
      version.review?.decision !== "approved" ||
      version.review.revision !== version.revision ||
      !version.fields ||
      typeof version.fields !== "object" ||
      !isComplete(version.fields)
    )
      return undefined;
    versions[locale] = version.fields;
  }
  return versions;
}

export function hasText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

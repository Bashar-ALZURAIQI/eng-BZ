import type { Locale } from "../locales";
import {
  approvedTranslations,
  hasText,
  type CanonicalRecord,
} from "./manual.ts";
import { isRichContent, isSafeRichLink } from "./rich.ts";
import type {
  LocalizedList,
  LocalizedText,
  ProjectEditorial,
  ProjectVersionFields,
  PublicProject,
} from "./types";

function byLocale<T>(
  value: (locale: Locale) => T,
): Readonly<Record<Locale, T>> {
  return { en: value("en"), ar: value("ar"), tr: value("tr") };
}

function hasTextList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.length > 0 && value.every(hasText);
}

export function collect<Record, View>(
  records: readonly Record[],
  project: (record: Record) => View | undefined,
) {
  return records.flatMap((record) => {
    const view = project(record);
    return view ? [view] : [];
  });
}

/** Shared fields are selected by the adapter. Editorial client output is never a raw spread. */
export function editorialView<
  Shared,
  Fields,
  SafeShared,
  TextKey extends keyof Fields,
  ListKey extends keyof Fields,
  OptionalKey extends keyof Fields,
>(
  record: CanonicalRecord<Shared, Fields>,
  selectShared: (shared: Shared) => SafeShared,
  requiredText: readonly TextKey[],
  requiredLists: readonly ListKey[],
  optionalText: readonly OptionalKey[],
) {
  const versions = approvedTranslations(
    record,
    (fields): fields is Fields =>
      requiredText.every((key) => hasText(fields[key])) &&
      requiredLists.every((key) => hasTextList(fields[key])),
  );
  if (!versions) return undefined;
  const text = {} as Record<TextKey, LocalizedText>;
  const lists = {} as Record<ListKey, LocalizedList>;
  const optional = {} as Partial<Record<OptionalKey, LocalizedText>>;
  for (const key of requiredText)
    text[key] = byLocale((locale) => versions[locale][key] as string);
  for (const key of requiredLists)
    lists[key] = byLocale(
      (locale) => versions[locale][key] as readonly string[],
    );
  for (const key of optionalText) {
    if (
      hasText(versions.en[key]) &&
      hasText(versions.ar[key]) &&
      hasText(versions.tr[key])
    ) {
      optional[key] = byLocale((locale) => versions[locale][key] as string);
    }
  }
  return {
    id: record.id,
    ...selectShared(record.shared),
    ...text,
    ...lists,
    ...optional,
  };
}

export function projectView(
  record: ProjectEditorial,
): PublicProject | undefined {
  const versions = approvedTranslations(
    record,
    (fields): fields is ProjectVersionFields =>
      hasText(fields.title) &&
      hasText(fields.summary) &&
      hasText(fields.role) &&
      hasTextList(fields.highlights) &&
      isRichContent(fields.caseStudy),
  );
  const {
    slug,
    verification,
    featured,
    order,
    category,
    maturity,
    technologies,
    repository,
    provenance,
  } = record.shared;
  if (
    !versions ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    !isSafeRichLink(repository)
  )
    return undefined;
  return {
    id: record.id,
    slug,
    verification,
    featured,
    order,
    category,
    maturity,
    technologies,
    repository,
    provenance,
    title: byLocale((locale) => versions[locale].title),
    summary: byLocale((locale) => versions[locale].summary),
    role: byLocale((locale) => versions[locale].role),
    highlights: byLocale((locale) => versions[locale].highlights),
    caseStudy: byLocale((locale) => versions[locale].caseStudy),
  };
}

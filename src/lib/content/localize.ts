import type { Locale } from "../locales";
import type { LocalizedList, LocalizedText } from "./types";

export function localize(text: LocalizedText, locale: Locale): string {
  return text[locale];
}

export function localizeList(
  list: LocalizedList,
  locale: Locale,
): readonly string[] {
  return list[locale];
}

export function formatCount(
  count: number,
  locale: Locale,
  singular: string,
  plural: string,
): string {
  const word = count === 1 ? singular : plural;
  return `${count} ${word}`;
}

export function formatYearRange(
  locale: Locale,
  range: { startYear?: number; endYear?: number; ongoing?: boolean },
  present: string,
): string | undefined {
  const year = new Intl.NumberFormat(locale, { useGrouping: false });
  const start = range.startYear;
  const end = range.endYear;
  if (start === undefined)
    return end === undefined ? undefined : year.format(end);
  if (range.ongoing) return `${year.format(start)} – ${present}`;
  if (end === undefined || start === end) return year.format(start);
  return `${year.format(start)} – ${year.format(end)}`;
}

export function formatEvidenceDate(
  locale: Locale,
  date: string,
): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  )
    return undefined;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(parsed);
}

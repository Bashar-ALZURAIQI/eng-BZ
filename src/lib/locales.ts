export const locales = {
  en: { label: "English", direction: "ltr" },
  ar: { label: "العربية", direction: "rtl" },
  tr: { label: "Türkçe", direction: "ltr" },
} as const;

export type Locale = keyof typeof locales;

export function isLocale(value: string): value is Locale {
  return Object.hasOwn(locales, value);
}

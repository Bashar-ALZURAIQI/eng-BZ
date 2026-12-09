import type { ReactNode } from "react";
import { locales, type Locale } from "../lib/locales";
import { motionBootstrap } from "../lib/motion";
import { defaultTheme, themeBootstrap } from "../lib/theme";
import {
  appearanceCssVariables,
  defaultAppearanceConfig,
  type AppearanceConfig,
} from "../lib/design/appearance";

export function DocumentShell({
  locale,
  children,
  appearance,
}: {
  locale: Locale;
  children: ReactNode;
  appearance?: AppearanceConfig | null;
}) {
  const rules = (
    theme: "light" | "dark",
    page?: NonNullable<Parameters<typeof appearanceCssVariables>[2]>["key"],
  ) => {
    if (!appearance) return "";
    const variables = appearanceCssVariables(
      appearance,
      theme,
      page ? { key: page, locale } : undefined,
    );
    const baseline = appearanceCssVariables(defaultAppearanceConfig, theme);
    const fonts = appearance.typography[locale];
    const scale = appearance.typography.scale;
    const inherited = page
      ? appearanceCssVariables(appearance, theme)
      : baseline;
    const inheritedFonts = page
      ? fonts
      : defaultAppearanceConfig.typography[locale];
    const inheritedScale = page
      ? scale
      : defaultAppearanceConfig.typography.scale;
    const mapped: Record<string, [string | number, string | number]> = {
      "--font-heading": [
        `"${fonts.heading}",sans-serif`,
        `"${inheritedFonts.heading}",sans-serif`,
      ],
      "--font-body": [
        `"${fonts.body}",sans-serif`,
        `"${inheritedFonts.body}",sans-serif`,
      ],
      "--leading-body": [scale.bodyLineHeight, inheritedScale.bodyLineHeight],
      "--leading-heading": [
        scale.headingLineHeight,
        inheritedScale.headingLineHeight,
      ],
      "--type-page": [scale.headingSize, inheritedScale.headingSize],
      "--type-body": [scale.baseSize, inheritedScale.baseSize],
      "--body-weight": [scale.bodyWeight, inheritedScale.bodyWeight],
      "--heading-weight": [scale.headingWeight, inheritedScale.headingWeight],
      "--tracking-heading": [scale.letterSpacing, inheritedScale.letterSpacing],
      "--color-action-hover": [
        variables["--color-action"],
        inherited["--color-action"],
      ],
    };
    return [
      ...Object.entries(variables).filter(
        ([key, value]) => value !== inherited[key],
      ),
      ...Object.entries(mapped)
        .filter(([, [value, original]]) => value !== original)
        .map(([key, [value]]) => [key, value]),
    ]
      .map(([key, value]) => `${key}:${value}`)
      .join(";");
  };
  const configuredPages = new Set(
    appearance?.pageOverrides
      .filter((entry) => entry.locale === "all" || entry.locale === locale)
      .map((entry) => entry.page),
  );
  const stylesheet = (["dark", "light"] as const)
    .map((theme) => {
      const forSelection = (selection: string) => {
        const scope = `html[data-theme="${selection}"]`;
        return [
          `${scope}{${rules(theme)}}`,
          ...Array.from(
            configuredPages,
            (page) =>
              `${scope}:has(.motion-frame[data-motion-route="${page}"]){${rules(theme, page)}}`,
          ),
        ].join("");
      };
      return `${forSelection(theme)}@media(prefers-color-scheme:${theme}){${forSelection("system")}}`;
    })
    .join("");
  return (
    <html
      lang={locale}
      dir={locales[locale].direction}
      data-theme={appearance?.defaultTheme ?? defaultTheme}
      data-motion={appearance?.motion.preference ?? "system"}
      suppressHydrationWarning
    >
      {/* Run the theme bootstrap in the App Router document before the body can paint. */}
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        {appearance && <style>{stylesheet}</style>}
        <script
          id="eng-bz-theme"
          dangerouslySetInnerHTML={{ __html: themeBootstrap }}
        />
        <script
          id="eng-bz-motion"
          dangerouslySetInnerHTML={{ __html: motionBootstrap }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}

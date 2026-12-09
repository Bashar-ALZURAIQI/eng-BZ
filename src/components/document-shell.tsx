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
    const baselineFonts = defaultAppearanceConfig.typography[locale];
    const scale = appearance.typography.scale;
    const baselineScale = defaultAppearanceConfig.typography.scale;
    const mapped: Record<string, [string | number, string | number]> = {
      "--font-heading": [
        `"${fonts.heading}",sans-serif`,
        `"${baselineFonts.heading}",sans-serif`,
      ],
      "--font-body": [
        `"${fonts.body}",sans-serif`,
        `"${baselineFonts.body}",sans-serif`,
      ],
      "--leading-body": [scale.bodyLineHeight, baselineScale.bodyLineHeight],
      "--leading-heading": [
        scale.headingLineHeight,
        baselineScale.headingLineHeight,
      ],
      "--type-page": [scale.headingSize, baselineScale.headingSize],
      "--type-body": [scale.baseSize, baselineScale.baseSize],
      "--body-weight": [scale.bodyWeight, baselineScale.bodyWeight],
      "--heading-weight": [scale.headingWeight, baselineScale.headingWeight],
      "--tracking-heading": [scale.letterSpacing, baselineScale.letterSpacing],
      "--color-action-hover": [
        variables["--color-action"],
        baseline["--color-action"],
      ],
    };
    return [
      ...Object.entries(variables).filter(
        ([key, value]) => page || value !== baseline[key],
      ),
      ...Object.entries(mapped)
        .filter(
          ([key, [value, original]]) =>
            value !== original || (page && key === "--color-action-hover"),
        )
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

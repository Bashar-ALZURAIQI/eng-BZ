import type { ReactNode } from "react";
import { locales, type Locale } from "../lib/locales";
import { motionBootstrap } from "../lib/motion";
import { defaultTheme, themeBootstrap } from "../lib/theme";

export function DocumentShell({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  return (
    <html
      lang={locale}
      dir={locales[locale].direction}
      data-theme={defaultTheme}
      data-motion="system"
      suppressHydrationWarning
    >
      {/* Run the theme bootstrap in the App Router document before the body can paint. */}
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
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

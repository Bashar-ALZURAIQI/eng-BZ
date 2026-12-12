import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DocumentShell } from "../../../../../../components/document-shell";
import { RouteMotion } from "../../../../../../components/motion/route-motion";
import { SiteFooter } from "../../../../../../components/site-footer";
import { SiteHeader } from "../../../../../../components/site-header";
import { adminHref, phrase } from "../../../../../../lib/admin/labels";
import { loadDraftAppearancePreview } from "../../../../../../lib/admin/preview";
import { appearanceMotion } from "../../../../../../lib/design/appearance-motion";
import { messages } from "../../../../../../lib/messages";
import "../../../../../globals.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = {
  robots: { index: false, follow: false, noarchive: true },
};

export default async function DraftPreviewLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string; page: string; revision: string }>;
}) {
  const { locale: localeInput, page: pageInput, revision } = await params;
  const preview = await loadDraftAppearancePreview(
    localeInput,
    pageInput,
    revision,
  );
  const locale = preview.locale;
  const copy = messages[locale];
  const appearance = preview.appearance;
  const publicPath = `/${locale}${preview.page === "home" ? "" : `/${preview.page}`}`;
  const studio = preview.page === "home" ? "appearance" : "portrait";

  return (
    <DocumentShell locale={locale} appearance={appearance}>
      <a className="skip-link" href="#main">
        {copy.skip}
      </a>
      <aside className="draft-preview-notice">
        <span>
          {phrase(
            locale,
            `Private draft preview · revision ${preview.revision}`,
            `معاينة مسودة خاصة · الإصدار ${preview.revision}`,
            `Özel taslak önizlemesi · ${preview.revision}. sürüm`,
          )}
        </span>
        <a href={`${adminHref(locale, studio)}?revision=${preview.revisionId}`}>
          {phrase(
            locale,
            "Return to studio",
            "العودة إلى الاستوديو",
            "Stüdyoya dön",
          )}
        </a>
      </aside>
      <SiteHeader
        locale={locale}
        copy={copy}
        visual={{
          header: appearance.header,
          brand: appearance.brand,
          internalPages: appearance.internalPages,
        }}
        pathnameOverride={publicPath}
      />
      <RouteMotion
        configuration={appearanceMotion(appearance)}
        locale={locale}
        copy={copy}
        showBreadcrumbs={appearance.internalPages.breadcrumbs}
        readingRail={appearance.internalPages.readingRail}
        pageOverride={preview.page === "home" ? "home" : "about"}
        pathnameOverride={publicPath}
      >
        {children}
      </RouteMotion>
      <SiteFooter
        locale={locale}
        visual={{ footer: appearance.footer, brand: appearance.brand }}
      />
    </DocumentShell>
  );
}

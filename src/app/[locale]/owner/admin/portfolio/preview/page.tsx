import { notFound } from "next/navigation";
import { z } from "zod";
import {
  AudiencePage,
  audiencePreview,
} from "../../../../../../components/public/audience-page";
import { adminRead } from "../../../../../../lib/admin/data";
import { adminHref, phrase } from "../../../../../../lib/admin/labels";
import { ownerLocale } from "../../../../../../lib/owner/pages";
import { PortfolioPreviewFrame } from "../../../../../../components/admin/portfolio-preview-frame";
import "../../content/studio.css";
import "../portfolio-studio.css";

export default async function PreviewPortfolio({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ audience?: string; revision?: string }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const input = z
    .object({
      audience: z.enum(["professional", "academic"]),
      revision: z.uuid(),
    })
    .safeParse(await searchParams);
  if (!input.success) notFound();
  const { audience, revision } = input.data;
  const [result, live] = await Promise.all([
    client.rpc("portfolio_preview", {
      p_audience: audience,
      p_revision: revision,
      p_locale: locale,
    }),
    client.rpc("portfolio_audience_state", {
      p_audience: audience,
      p_locale: locale,
    }),
  ]);
  const composition = audiencePreview.safeParse(result.data);
  if (!composition.success) notFound();
  const published = z
    .object({
      revision: z.uuid().nullable(),
      records: z.array(z.uuid()).nullable(),
    })
    .safeParse(live.data);
  const root = (language: string) =>
    `/${language}/owner/admin/portfolio/preview?audience=${audience}&revision=${revision}`;
  const known = new Set(published.data?.records ?? []);
  const present = new Set(composition.data.records.map((row) => row.item_id));
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  return (
    <div className="editorial-studio">
      <header className="b3-hero portfolio-header">
        <div>
          <strong>
            {t(
              "Protected portfolio preview",
              "معاينة الملف الشخصي المحمية",
              "Korumalı portföy önizlemesi",
            )}
          </strong>
          {published.success && (
            <p>
              {published.data.revision === revision
                ? t(
                    "Current published revision",
                    "الإصدار المنشور حاليًا",
                    "Geçerli yayımlanan sürüm",
                  )
                : t(
                    "Saved selection · private preview",
                    "تحديد محفوظ · معاينة خاصة",
                    "Kaydedilen seçim · özel önizleme",
                  )}
            </p>
          )}
          <a
            className="ui-link"
            href={adminHref(locale, "portfolio") + "?audience=" + audience}
          >
            {phrase(
              locale,
              "Back to audience revisions",
              "العودة إلى إصدارات الجمهور",
              "Kitle sürümlerine dön",
            )}
          </a>
        </div>
        <nav
          className="studio-switch"
          aria-label={t("Preview language", "لغة المعاينة", "Önizleme dili")}
        >
          {(["en", "ar", "tr"] as const).map((language) => (
            <a
              key={language}
              href={root(language)}
              hrefLang={language}
              lang={language}
              aria-current={language === locale ? "page" : undefined}
            >
              {language.toUpperCase()}
            </a>
          ))}
        </nav>
      </header>
      {published.success && published.data.revision !== revision && (
        <p className="studio-panel">
          {t(
            "Visible in this preview only",
            "ظاهرة في هذه المعاينة فقط",
            "Yalnızca bu önizlemede görünür",
          )}{" "}
          · {[...present].filter((id) => !known.has(id)).length}
        </p>
      )}
      <PortfolioPreviewFrame locale={locale}>
        <AudiencePage
          locale={locale}
          audience={audience}
          composition={composition.data}
        />
      </PortfolioPreviewFrame>
    </div>
  );
}

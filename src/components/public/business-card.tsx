import type { PublishedCard } from "../../lib/content/business-card";
import { isSafeRichLink } from "../../lib/content/rich";
import type { Locale } from "../../lib/locales";
import { phrase } from "../../lib/admin/labels";
import { loadPublishedAppearance } from "../../lib/supabase/publication";
import { appearancePortraitVisible } from "../../lib/design/appearance";
import type { AppearanceConfig } from "../../lib/design/appearance";
import { appearanceMotion } from "../../lib/design/appearance-motion";
import { cardDestination } from "../../lib/content/business-card-data";
import { PageHeader } from "../page-header";
import { PublishedPortrait } from "../published-portrait";
import { CardShare } from "./card-share";

export async function BusinessCard({
  card,
  locale,
  preview = false,
  appearanceDraft,
}: {
  card: PublishedCard;
  locale: Locale;
  preview?: boolean;
  appearanceDraft?: AppearanceConfig;
}) {
  const appearance =
    appearanceDraft ?? (card.portrait ? await loadPublishedAppearance() : null);
  const portrait = appearance?.portrait;
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const root = `/api/card/${locale}`;
  const fields = {
    title: card.fields.title ? (
      <p>
        <bdi>{card.fields.title}</bdi>
      </p>
    ) : null,
    organization: card.fields.organization ? (
      <p>
        <bdi>{card.fields.organization}</bdi>
      </p>
    ) : null,
    bio: card.fields.bio ? <p dir="auto">{card.fields.bio}</p> : null,
    email: card.email ? (
      <a className="ui-link" href={`mailto:${card.email}`}>
        <bdi>{card.email}</bdi>
      </a>
    ) : null,
    phone: card.phone ? (
      <a className="ui-link" href={`tel:${card.phone}`}>
        <bdi>{card.phone}</bdi>
      </a>
    ) : null,
    links: card.links.length ? (
      <ul>
        {card.links
          .filter(
            ({ url }) => url.startsWith("https://") && isSafeRichLink(url),
          )
          .map(({ label, url }) => (
            <li key={url}>
              <a className="ui-link" href={url}>
                <bdi>{label}</bdi>
              </a>
            </li>
          ))}
      </ul>
    ) : null,
    portfolio: card.portfolio ? (
      <a className="ui-link" href={`/${locale}`}>
        {t("Portfolio", "الملف الشخصي", "Portföy")}
      </a>
    ) : null,
  };
  return (
    <article className="ui-card business-card" data-variant={card.variant}>
      <div className="business-card-header">
        <PageHeader title={card.name} lead="" />
        {card.portrait &&
          portrait &&
          appearancePortraitVisible(portrait, "card") && (
            <PublishedPortrait
              config={portrait}
              locale={locale}
              ownerPreview={Boolean(appearanceDraft)}
              motion={appearanceMotion(appearance).presets.about}
            />
          )}
      </div>
      <div className="business-card-details">
        {card.order.map(
          (field) => fields[field] && <div key={field}>{fields[field]}</div>,
        )}
      </div>
      {!preview && (
        <>
          <a className="ui-button" href={`${root}/vcard`}>
            {t("Download vCard", "تنزيل vCard", "vCard indir")}
          </a>
          <figure>
            <Image
              unoptimized
              src={`${root}/qr`}
              width={144}
              height={144}
              alt={t("Card QR code", "رمز QR للبطاقة", "Kart Kare Kodu")}
            />
            <figcaption>
              {t(
                "Card preview URL",
                "رابط معاينة البطاقة",
                "Kart önizleme adresi",
              )}
            </figcaption>
          </figure>
          <CardShare locale={locale} url={cardDestination(locale)} />
        </>
      )}
    </article>
  );
}
import Image from "next/image";

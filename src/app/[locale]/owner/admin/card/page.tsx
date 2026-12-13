import { z } from "zod";
import "./card-workspace.css";
import { EditorialOperation } from "../../../../../components/admin/editorial-controls";
import {
  CardTranslations,
  CardWorkspace,
} from "../../../../../components/admin/card-workspace";
import {
  CardDownloads,
  CardVisibility,
  CardPortrait,
  ReuseCardRevision,
} from "../../../../../components/admin/card-studio-controls";
import {
  cardDestination,
  loadBusinessCard,
} from "../../../../../lib/content/business-card-data";
import { loadPublishedAppearance } from "../../../../../lib/supabase/publication";
import { appearancePortraitVisible } from "../../../../../lib/design/appearance";
import "../content/studio.css";
import { BusinessCard } from "../../../../../components/public/business-card";
import { adminRead } from "../../../../../lib/admin/data";
import { saveBusinessCard } from "../../../../../lib/admin/card-actions";
import { adminHref, phrase } from "../../../../../lib/admin/labels";
import {
  cardConfig,
  cardVariants,
  publishedCard,
} from "../../../../../lib/content/business-card";
import { ownerLocale } from "../../../../../lib/owner/pages";
import { locales, type Locale } from "../../../../../lib/locales";

const snapshot = z.object({
  live: z.uuid().nullable(),
  revisions: z.array(
    z.object({
      id: z.uuid(),
      profile_id: z.uuid(),
      created_at: z.iso.datetime({ offset: true }),
      config: cardConfig,
    }),
  ),
});

export default async function ManageCard({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ preview?: string; reuse?: string; section?: string }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const query = await searchParams;
  const selection = z.uuid().safeParse(query.preview ?? query.reuse);
  const [history, profiles, display] = await Promise.all([
    client.rpc("business_card_state"),
    client
      .from("public_content")
      .select("item_id,title")
      .eq("kind", "profile")
      .eq("locale", locale),
    selection.success
      ? client.rpc("business_card_read", {
          p_locale: locale,
          p_preview: selection.data,
        })
      : null,
  ]);
  const current = snapshot.safeParse(history.data).data;
  const preview = publishedCard.safeParse(display?.data).data;
  const root = adminHref(locale, "card");
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  const labels = {
    title: t("Professional title", "المسمى المهني", "Mesleki unvan"),
    organization: t("Organization", "المؤسسة", "Kuruluş"),
    bio: t("Short biography", "سيرة موجزة", "Kısa biyografi"),
    email: t(
      "Approved profile email",
      "بريد الملف المعتمد",
      "Onaylı profil e-postası",
    ),
    phone: t("Public phone", "هاتف عام", "Herkese açık telefon"),
    links: t(
      "Approved profile links",
      "روابط الملف المعتمدة",
      "Onaylı profil bağlantıları",
    ),
    portfolio: t("Portfolio link", "رابط الملف الشخصي", "Portföy bağlantısı"),
  };
  const variantLabels = {
    editorial: t("Editorial", "تحريري", "Editoryal"),
    compact: t("Compact", "مدمج", "Kompakt"),
    profile: t("Profile", "الملف المهني", "Profil"),
    centered: t("Centered", "متوسّط", "Ortalanmış"),
    technical: t("Technical", "تقني", "Teknik"),
    signature: t("Signature", "توقيع", "İmza"),
  };
  const langs = Object.keys(locales) as Locale[];
  const [published, appearance] = await Promise.all([
    current?.live
      ? Promise.all(langs.map((lang) => loadBusinessCard(lang)))
      : [],
    loadPublishedAppearance(),
  ]);
  const activeCard = published[langs.indexOf(locale)];
  const publicLinks = Object.fromEntries(
    langs.flatMap((lang, index) =>
      published[index]?.id === current?.live && published[index]
        ? [[lang, cardDestination(lang)]]
        : [],
    ),
  );
  const live = current?.revisions.find(({ id }) => id === current.live);
  const selected = current?.revisions.find(({ id }) => id === selection.data);
  const base = (query.section !== "versions" ? selected : null) ?? live;
  const previewCard = selection.success ? preview : activeCard;
  const portrait = appearance?.portrait;
  const portraitId =
    portrait?.appearance === "derivative" &&
    portrait.altText?.[locale] &&
    appearancePortraitVisible(portrait, "card")
      ? portrait.mediaId
      : null;
  const save = saveBusinessCard.bind(null, locale);
  const expected = (
    <input type="hidden" name="expected" value={current?.live ?? ""} />
  );
  const status = activeCard
    ? t("Published", "منشورة", "Yayımlandı")
    : current?.live
      ? t(
          "Public card unavailable",
          "البطاقة العامة غير متاحة",
          "Herkese açık kart kullanılamıyor",
        )
      : t("Unpublished", "غير منشورة", "Yayımlanmadı");
  const descriptions = {
    editorial: t(
      "An open layout for a short introduction.",
      "توزيع مفتوح للتعريف الموجز.",
      "Kısa tanıtım için ferah düzen.",
    ),
    compact: t(
      "A small footprint for essential details.",
      "مساحة صغيرة للبيانات الأساسية.",
      "Temel bilgiler için az yer kaplayan düzen.",
    ),
    profile: t(
      "A balanced profile header with room for contact details.",
      "رأس متوازن للملف مع مساحة للتواصل.",
      "İletişim bilgilerine yer ayıran dengeli profil başlığı.",
    ),
    centered: t(
      "A centered introduction with a symmetrical layout.",
      "تعريف في الوسط وتوزيع متناظر.",
      "Simetrik, ortalanmış tanıtım.",
    ),
    technical: t(
      "A structured grid for professional information.",
      "شبكة منظّمة للمعلومات المهنية.",
      "Mesleki bilgiler için düzenli ızgara.",
    ),
    signature: t(
      "A prominent name and a distinct header.",
      "اسم بارز ورأس مميز.",
      "Belirgin isim ve ayırt edici başlık.",
    ),
  };

  return (
    <div className="editorial-studio card-studio">
      <header className="b3-hero">
        <h1>
          {t(
            "Digital Card Studio",
            "استوديو بطاقة العمل الرقمية",
            "Dijital Kartvizit Stüdyosu",
          )}
        </h1>
      </header>
      {!current ? (
        <p role="status">
          {t(
            "Card workspace unavailable",
            "مساحة البطاقة غير متاحة",
            "Kart çalışma alanı kullanılamıyor",
          )}
        </p>
      ) : (
        <CardWorkspace
          key={`${current.live}:${selection.data ?? ""}`}
          locale={locale}
          action={save}
          status={status}
          initialTab={
            query.section === "sharing"
              ? 4
              : query.section === "versions"
                ? 5
                : 0
          }
          editable={Boolean(profiles.data?.length)}
          saved={Boolean(base)}
          fields={[
            <div key="design" className="card-studio-stack">
              <input type="hidden" name="operation" value="save" />
              {expected}
              {profiles.data?.length ? (
                <label>
                  {t("Published profile", "الملف المنشور", "Yayımlanan profil")}
                  <select
                    name="profile"
                    defaultValue={base?.profile_id}
                    required
                  >
                    {profiles.data.map(({ item_id, title }) => (
                      <option key={item_id} value={item_id ?? ""}>
                        {title}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p>
                  {t(
                    "Publish a reviewed profile before preparing a card.",
                    "انشر ملفًا مراجعًا قبل إعداد البطاقة.",
                    "Kart hazırlamadan önce incelenmiş bir profil yayımlayın.",
                  )}
                </p>
              )}
              <fieldset className="admin-card-style-options">
                <legend>{t("Card style", "نمط البطاقة", "Kart stili")}</legend>
                <div className="card-template-grid">
                  {cardVariants.map((style) => (
                    <label
                      className="studio-panel admin-card-style-option"
                      key={style}
                    >
                      <span className="card-template-choice">
                        <input
                          type="radio"
                          name="variant"
                          value={style}
                          required
                          defaultChecked={
                            (base?.config.variant ?? "editorial") === style
                          }
                        />
                        {variantLabels[style]}
                      </span>
                      <span
                        data-variant={style}
                        className="business-card admin-card-style-preview"
                        aria-hidden="true"
                      >
                        <span className="business-card-header">
                          {t("Sample profile", "ملف تجريبي", "Örnek profil")}
                        </span>
                        <span className="business-card-details">
                          <span />
                          <span />
                        </span>
                      </span>
                      <span>{descriptions[style]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>,
            <div key="information" className="card-studio-stack">
              <label>
                {labels.phone}
                <input
                  name="phone"
                  type="tel"
                  dir="ltr"
                  maxLength={16}
                  placeholder="+…"
                  defaultValue={base?.config.phone ?? ""}
                />
              </label>
              <p>
                {t(
                  "Email and professional links come from the published profile. Edit the title, organization and biography in Languages and translations.",
                  "يأتي البريد والروابط المهنية من الملف المنشور. حرّر المسمى والمؤسسة والنبذة في اللغات والترجمات.",
                  "E-posta ve bağlantılar yayımlanan profilden gelir. Unvan, kuruluş ve biyografiyi Diller ve çeviriler bölümünde düzenleyin.",
                )}
              </p>
              <CardVisibility
                locale={locale}
                labels={labels}
                order={base?.config.order ?? []}
              />
            </div>,
            <div key="photograph" className="card-studio-stack">
              <CardPortrait
                locale={locale}
                src={portraitId ? `/api/media/${portraitId}` : null}
                alt={portrait?.altText?.[locale] ?? ""}
              />
              <label className="card-template-choice">
                <input
                  type="checkbox"
                  name="portrait"
                  defaultChecked={base?.config.portrait}
                />
                {t(
                  "Show approved photograph",
                  "إظهار الصورة المعتمدة",
                  "Onaylı fotoğrafı göster",
                )}
              </label>
              <p>
                {t(
                  "To replace or crop this photo, update the approved image and enable card placement in Portrait Studio.",
                  "لاستبدال الصورة أو اقتصاصها، حدّث الصورة المعتمدة وفعّل موضع البطاقة في استوديو الصور.",
                  "Fotoğrafı değiştirmek veya kırpmak için Portre Stüdyosu’nda onaylı görseli güncelleyin ve kart yerleşimini açın.",
                )}
              </p>
              <a className="ui-link" href={adminHref(locale, "portrait")}>
                {t(
                  "Open Portrait Studio",
                  "فتح استوديو الصور",
                  "Portre Stüdyosu’nu aç",
                )}
              </a>
            </div>,
            <CardTranslations
              key="translations"
              locale={locale}
              labels={labels}
              values={base?.config.translations ?? {}}
            />,
          ]}
          preview={
            <>
              <h2>
                {selection.success
                  ? t(
                      "Protected saved revision",
                      "إصدار محفوظ ومحمي",
                      "Korumalı kayıtlı sürüm",
                    )
                  : t(
                      "Published preview",
                      "معاينة المنشور",
                      "Yayımlanan önizleme",
                    )}
              </h2>
              {previewCard ? (
                <BusinessCard card={previewCard} locale={locale} preview />
              ) : (
                <p>
                  {t(
                    "Save a draft or select a revision to preview the card.",
                    "احفظ مسودة أو اختر إصدارًا لمعاينة البطاقة.",
                    "Kartı önizlemek için taslak kaydedin veya sürüm seçin.",
                  )}
                </p>
              )}
            </>
          }
          sharing={<CardDownloads locale={locale} links={publicLinks} />}
          versions={
            <div className="card-studio-stack">
              <h2>
                {t(
                  "Publishing and versions",
                  "النشر والإصدارات",
                  "Yayın ve sürümler",
                )}
              </h2>
              {current.live && (
                <EditorialOperation
                  action={save}
                  locale={locale}
                  label={t(
                    "Withdraw card",
                    "سحب البطاقة",
                    "Kartı yayından kaldır",
                  )}
                  confirmation={t(
                    "Remove the published card and its public downloads?",
                    "هل تريد سحب البطاقة المنشورة وتنزيلاتها العامة؟",
                    "Yayımlanan kart ve herkese açık indirmeler kaldırılsın mı?",
                  )}
                >
                  <input type="hidden" name="operation" value="withdraw" />
                  {expected}
                </EditorialOperation>
              )}
              {selected && preview && (
                <section className="studio-panel card-studio-stack">
                  <h3>
                    {t(
                      "Privacy review for selected revision",
                      "مراجعة خصوصية الإصدار المحدد",
                      "Seçilen sürümün gizlilik incelemesi",
                    )}
                  </h3>
                  <p>
                    {t(
                      "Review the visible name, content and contacts before publishing this revision for all languages.",
                      "راجع الاسم والمحتوى وبيانات الاتصال الظاهرة قبل نشر هذا الإصدار بكل اللغات.",
                      "Bu sürümü tüm dillerde yayımlamadan önce görünen ad, içerik ve iletişim bilgilerini inceleyin.",
                    )}
                  </p>
                  <BusinessCard card={preview} locale={locale} preview />
                  {activeCard && activeCard.id !== preview.id && (
                    <details>
                      <summary>
                        {t(
                          "Compare with published card",
                          "المقارنة بالبطاقة المنشورة",
                          "Yayımlanan kartla karşılaştır",
                        )}
                      </summary>
                      <BusinessCard card={activeCard} locale={locale} preview />
                    </details>
                  )}
                  {selected.id !== current.live && (
                    <EditorialOperation
                      action={save}
                      locale={locale}
                      label={t(
                        "Publish this revision",
                        "نشر هذا الإصدار",
                        "Bu sürümü yayımla",
                      )}
                      confirmation={t(
                        "Make this revision and its allowed details public?",
                        "هل تريد إتاحة هذا الإصدار وبياناته المسموح بها للعامة؟",
                        "Bu sürüm ve izin verilen bilgileri herkese açık olsun mu?",
                      )}
                    >
                      <input type="hidden" name="operation" value="publish" />
                      <input type="hidden" name="id" value={selected.id} />
                      {expected}
                    </EditorialOperation>
                  )}
                  <ReuseCardRevision
                    locale={locale}
                    href={`${root}?reuse=${selected.id}`}
                  />
                </section>
              )}
              <h3>
                {t(
                  "Card revision history",
                  "سجل إصدارات البطاقة",
                  "Kart sürüm geçmişi",
                )}
              </h3>
              {!current.revisions.length && (
                <p>
                  {t(
                    "No saved revisions.",
                    "لا توجد إصدارات محفوظة.",
                    "Kayıtlı sürüm yok.",
                  )}
                </p>
              )}
              <ol className="card-studio-history">
                {current.revisions.map(({ id, created_at, config }) => (
                  <li key={id}>
                    <a
                      className="ui-link"
                      href={`${root}?preview=${id}&section=versions`}
                    >
                      <time dateTime={created_at}>
                        {new Date(created_at).toLocaleString(locale)}
                      </time>
                    </a>
                    <span>{variantLabels[config.variant]}</span>
                    {id === current.live && (
                      <span className="studio-badge">
                        {t("Published", "منشورة", "Yayımlandı")}
                      </span>
                    )}
                    {id === selected?.id && (
                      <span className="studio-badge">
                        {t(
                          "Selected revision",
                          "الإصدار المحدد",
                          "Seçili sürüm",
                        )}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          }
        />
      )}
    </div>
  );
}

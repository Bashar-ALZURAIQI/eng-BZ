import { z } from "zod";
import "./card-workspace.css";
import { AdminForm } from "../../../../../components/admin/form";
import { BusinessCard } from "../../../../../components/public/business-card";
import { adminRead } from "../../../../../lib/admin/data";
import { saveBusinessCard } from "../../../../../lib/admin/card-actions";
import { adminHref, phrase } from "../../../../../lib/admin/labels";
import {
  cardConfig,
  cardFields,
  cardVariants,
  publishedCard,
} from "../../../../../lib/content/business-card";
import { ownerLocale } from "../../../../../lib/owner/pages";
import { locales } from "../../../../../lib/locales";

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
  searchParams: Promise<{ preview?: string }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const selection = z.uuid().safeParse((await searchParams).preview);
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
  const base =
    current?.revisions.find(({ id }) => id === selection.data) ??
    current?.revisions.find(({ id }) => id === current.live);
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
  return (
    <>
      <header className="admin-heading">
        <h1>
          {t(
            "Digital business card",
            "بطاقة العمل الرقمية",
            "Dijital kartvizit",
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
        <>
          {preview && (
            <section className="admin-card">
              <h2>
                {t("Protected preview", "معاينة محمية", "Korumalı önizleme")}
              </h2>
              <BusinessCard card={preview} locale={locale} preview />
            </section>
          )}
          {profiles.data?.length ? (
            <AdminForm
              locale={locale}
              action={saveBusinessCard.bind(null, locale)}
              submit={t(
                "Save draft and preview",
                "حفظ المسودة ومعاينتها",
                "Taslağı kaydet ve önizle",
              )}
            >
              <input type="hidden" name="operation" value="save" />
              <input type="hidden" name="expected" value={current.live ?? ""} />
              <label>
                {t("Published profile", "الملف المنشور", "Yayımlanan profil")}
                <select name="profile" defaultValue={base?.profile_id} required>
                  {profiles.data.map(({ item_id, title }) => (
                    <option key={item_id} value={item_id ?? ""}>
                      {title}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="admin-card-style-options">
                <legend>{t("Card style", "نمط البطاقة", "Kart stili")}</legend>
                <div className="admin-field-grid">
                  {cardVariants.map((style) => (
                    <label
                      className="admin-card admin-card-style-option"
                      key={style}
                    >
                      <span className="admin-inline">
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
                    </label>
                  ))}
                </div>
              </fieldset>
              <label>
                <input
                  type="checkbox"
                  name="portrait"
                  defaultChecked={base?.config.portrait}
                />
                {t(
                  "Use approved Portrait Studio image",
                  "استخدام الصورة المعتمدة من الاستوديو",
                  "Onaylı Portre Stüdyosu görselini kullan",
                )}
              </label>
              <label>
                {labels.phone}
                <input
                  name="phone"
                  type="tel"
                  dir="ltr"
                  maxLength={16}
                  defaultValue={base?.config.phone ?? ""}
                />
              </label>
              <div className="admin-field-grid">
                {cardFields.map((field, index) => (
                  <fieldset key={field}>
                    <legend>{labels[field]}</legend>
                    <label>
                      <input
                        type="checkbox"
                        name={`show-${field}`}
                        defaultChecked={base?.config.order.includes(field)}
                      />
                      {t("Show", "عرض", "Göster")}
                    </label>
                    <label>
                      {t("Order", "الترتيب", "Sıra")}
                      <input
                        type="number"
                        name={`order-${field}`}
                        min={1}
                        max={7}
                        defaultValue={
                          base?.config.order.includes(field)
                            ? base.config.order.indexOf(field) + 1
                            : index + 1
                        }
                      />
                    </label>
                  </fieldset>
                ))}
              </div>
              <div className="admin-field-grid">
                {(Object.keys(locales) as (keyof typeof locales)[]).map(
                  (lang) => (
                    <fieldset
                      key={lang}
                      lang={lang}
                      dir={locales[lang].direction}
                    >
                      <legend>{locales[lang].label}</legend>
                      {(["title", "organization", "bio"] as const).map(
                        (field) => (
                          <label key={field}>
                            {labels[field]}
                            <textarea
                              name={`${lang}-${field}`}
                              rows={field === "bio" ? 3 : 1}
                              maxLength={field === "bio" ? 800 : 180}
                              defaultValue={
                                base?.config.translations[lang][field] ?? ""
                              }
                            />
                          </label>
                        ),
                      )}
                    </fieldset>
                  ),
                )}
              </div>
            </AdminForm>
          ) : (
            <p>
              {t(
                "Publish a reviewed profile before preparing a card.",
                "انشر ملفًا مراجعًا قبل إعداد البطاقة.",
                "Kart hazırlamadan önce incelenmiş bir profil yayımlayın.",
              )}
            </p>
          )}
          {current.live && (
            <AdminForm
              locale={locale}
              action={saveBusinessCard.bind(null, locale)}
              submit={t(
                "Withdraw card",
                "سحب البطاقة",
                "Kartı yayından kaldır",
              )}
              secondary
            >
              <input type="hidden" name="operation" value="withdraw" />
              <input type="hidden" name="expected" value={current.live} />
            </AdminForm>
          )}
          <section className="admin-card">
            <h2>
              {t(
                "Card revision history",
                "سجل إصدارات البطاقة",
                "Kart sürüm geçmişi",
              )}
            </h2>
            {current.revisions.map(({ id, created_at }) => (
              <div key={id}>
                <a className="ui-link" href={`${root}?preview=${id}`}>
                  <time dateTime={created_at}>
                    {new Date(created_at).toLocaleString(locale)}
                  </time>
                </a>
                {id === current.live ? (
                  <span> · {t("Published", "منشور", "Yayımlandı")}</span>
                ) : (
                  <AdminForm
                    locale={locale}
                    action={saveBusinessCard.bind(null, locale)}
                    submit={t(
                      "Publish this revision",
                      "نشر هذا الإصدار",
                      "Bu sürümü yayımla",
                    )}
                    secondary
                  >
                    <input type="hidden" name="operation" value="publish" />
                    <input
                      type="hidden"
                      name="expected"
                      value={current.live ?? ""}
                    />
                    <input type="hidden" name="id" value={id} />
                  </AdminForm>
                )}
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}

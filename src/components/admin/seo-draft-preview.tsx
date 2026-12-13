import Image from "next/image";
import { phrase } from "../../lib/admin/labels";
import { isSocialImage } from "../../lib/design/brand-assets";
import { locales, type Locale } from "../../lib/locales";
import { localeHref } from "../../lib/site";
import {
  formatSeoTitle,
  type SeoConfig,
  type SeoRouteOverride,
} from "../../lib/seo/seo";

export function SeoDraftPreview({
  config,
  page,
  locale,
  mobile,
}: {
  config: SeoConfig;
  page: SeoRouteOverride;
  locale: Locale;
  mobile?: boolean;
}) {
  const text = page.translations[locale];
  const title = formatSeoTitle(config, locale, text.title);
  const domain = config.indexingPolicy.verifiedDomain;
  const url = (language: Locale) =>
    (domain ? "https://" + domain : "") + localeHref(language, page.path);
  const image = [page.socialImage, config.siteDefaults.socialImage].find(
    isSocialImage,
  );
  const comparable = (value: string) =>
    value.normalize("NFKC").trim().toLocaleLowerCase(locale);
  const duplicates = config.routes.filter(
    (route) =>
      route.route !== page.route &&
      (comparable(route.translations[locale].title) ===
        comparable(text.title) ||
        comparable(route.translations[locale].description) ===
          comparable(text.description)),
  );
  const t = (en: string, ar: string, tr: string) => phrase(locale, en, ar, tr);
  return (
    <div
      dir={locales[locale].direction}
      lang={locale}
      className={mobile === undefined ? undefined : "seo-sample"}
      data-mobile={mobile}
    >
      <section className="admin-card">
        <h3>
          {t(
            "Search result preview",
            "معاينة نتيجة البحث",
            "Arama sonucu önizlemesi",
          )}
        </h3>
        <p>
          <bdi>{url(locale)}</bdi>
        </p>
        <strong className="seo-result-title">{title}</strong>
        <p>{text.description}</p>
        {duplicates.length > 0 && (
          <p role="status">
            {t(
              "Another page uses the same title or description in this language.",
              "تستخدم صفحة أخرى العنوان أو الوصف نفسه بهذه اللغة.",
              "Başka bir sayfa bu dilde aynı başlığı veya açıklamayı kullanıyor.",
            )}
          </p>
        )}
      </section>
      <section className="admin-card">
        <h3>
          {t(
            "Social sharing preview",
            "معاينة المشاركة الاجتماعية",
            "Sosyal paylaşım önizlemesi",
          )}
        </h3>
        {image && (
          <Image
            src={image}
            alt=""
            width={480}
            height={252}
            unoptimized
            style={{ width: "100%", height: "auto" }}
          />
        )}
        <strong>{title}</strong>
        <p>{text.description}</p>
      </section>
      <section className="admin-card">
        <h3>
          {t(
            "Language alternatives",
            "روابط اللغات البديلة",
            "Alternatif dil bağlantıları",
          )}
        </h3>
        <dl>
          {(Object.keys(locales) as Locale[]).map((language) => (
            <div key={language}>
              <dt>{language.toUpperCase()}</dt>
              <dd>
                {mobile === undefined ? (
                  <bdi>{url(language)}</bdi>
                ) : (
                  <a
                    className="ui-link"
                    href={localeHref(language, page.path)}
                    hrefLang={language}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <bdi>{url(language)}</bdi>
                  </a>
                )}
              </dd>
            </div>
          ))}
        </dl>
        {mobile !== undefined && (
          <p>
            {t(
              "Draft canonical URL",
              "الرابط الأساسي في المسودة",
              "Taslak kanonik URL",
            )}{" "}
            · <bdi>{url(locale)}</bdi>
          </p>
        )}
        <p>
          {config.indexingPolicy.allowIndexing && page.indexable
            ? t(
                "The draft requests indexing. The production gate still applies.",
                "تطلب المسودة الفهرسة ويظل شرط بيئة الإنتاج سارياً.",
                "Taslak dizine ekleme istiyor. Üretim koşulu geçerliliğini koruyor.",
              )
            : t(
                "Indexing is disabled in this draft.",
                "الفهرسة معطّلة في هذه المسودة.",
                "Bu taslakta dizine ekleme kapalı.",
              )}
        </p>
      </section>
    </div>
  );
}

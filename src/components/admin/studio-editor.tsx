"use client";

import Image from "next/image";
import { useEffect, useState, type CSSProperties } from "react";
import type { z } from "zod";
import {
  appearanceCssVariables,
  appearancePages,
  defaultAppearanceConfig,
  pageAppearance,
  validateAppearanceConfig,
} from "../../lib/design/appearance";
import { defaultSeoConfig, validateSeoConfig } from "../../lib/seo/seo";
import { appearanceMotion } from "../../lib/design/appearance-motion";
import type { AdminReferences } from "../../lib/admin/editorial";
import { adminHref, phrase } from "../../lib/admin/labels";
import {
  asObject,
  validateStudio,
  type Studio,
  type StudioValue,
  type studioVersions,
} from "../../lib/admin/studio";
import { locales, type Locale } from "../../lib/locales";
import { AdminForm, type AdminAction } from "./form";
import { StudioSections, studioLabel } from "./studio-fields";
import { EngineeringScene } from "../motion/engineering-scene";

const appearanceSections = [
  "palettes",
  "typography",
  "layout",
  "shape",
  "defaultTheme",
  "header",
  "footer",
  "internalPages",
  "home",
  "featured",
  "brand",
  "motion",
  "pageOverrides",
];
const seoSections = [
  "identity",
  "siteDefaults",
  "routes",
  "redirects",
  "indexingPolicy",
];

export function StudioEditor({
  studio,
  locale,
  data,
  selected,
  media,
  action,
}: {
  studio: Studio;
  locale: Locale;
  data: z.infer<typeof studioVersions>;
  selected: z.infer<typeof studioVersions>["live"];
  media: AdminReferences["media"];
  action: AdminAction;
}) {
  const [draft, setDraft] = useState(asObject(selected.config));
  const [dirty, setDirty] = useState(false);
  const [previewTheme, setPreviewTheme] = useState<"light" | "dark">("dark");
  const [previewLocale, setPreviewLocale] = useState<Locale>(locale);
  const [mobile, setMobile] = useState(false);
  const [previewRoute, setPreviewRoute] = useState("home");
  const baseline = asObject(
    (studio === "seo"
      ? defaultSeoConfig
      : defaultAppearanceConfig) as StudioValue,
  );
  const valid = validateStudio(studio, draft);
  const appearance = studio === "seo" ? null : validateAppearanceConfig(draft);
  const seo = studio === "seo" ? validateSeoConfig(draft) : null;
  const fields =
    studio === "seo"
      ? seoSections
      : studio === "portrait"
        ? ["portrait"]
        : appearanceSections;
  const update = (next: Record<string, StudioValue>) => {
    setDraft(next);
    setDirty(true);
  };
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const operation = (
    id: string,
    kind: "publish" | "restore" | "baseline",
    label: string,
  ) => (
    <AdminForm action={action} locale={locale} submit={label} secondary>
      <input name="operation" type="hidden" value={kind} />
      <input name="source" type="hidden" value={id} />
      <input name="live" type="hidden" value={data.live.id} />
    </AdminForm>
  );
  const resolved = appearance?.success ? appearance.data : null;
  const previewPage =
    appearancePages.find((key) => key === previewRoute) ?? "home";
  const previewVisual = resolved
    ? pageAppearance(resolved, previewPage, previewLocale, previewTheme)
    : null;
  const previewMotion = appearanceMotion(resolved);
  const photo =
    resolved?.portrait.appearance === "derivative"
      ? media.find((item) => item.id === resolved.portrait.mediaId)
      : null;
  const placement = resolved?.portrait[mobile ? "mobile" : "desktop"];
  const seoPage = seo?.success
    ? seo.data.routes.find((page) => page.route === previewRoute)
    : null;
  const changes = Object.entries(draft)
    .filter(
      ([key, value]) =>
        JSON.stringify(asObject(data.live.config)[key]) !==
        JSON.stringify(value),
    )
    .map(([key]) => key);
  return (
    <>
      <div className="admin-inline">
        <p>
          {phrase(
            locale,
            "Selected revision",
            "الإصدار المختار",
            "Seçili sürüm",
          )}{" "}
          {selected.revision}
        </p>
        <p>
          {phrase(
            locale,
            "Published revision",
            "الإصدار المنشور",
            "Yayımlanan sürüm",
          )}{" "}
          {data.live.revision}
        </p>
      </div>
      <div className="admin-studio-grid">
        <section className="admin-form">
          <AdminForm
            action={action}
            locale={locale}
            submit={phrase(
              locale,
              "Save as draft",
              "حفظ كمسودة",
              "Taslak olarak kaydet",
            )}
          >
            <input name="operation" type="hidden" value="save" />
            <input name="source" type="hidden" value={selected.id} />
            <input name="live" type="hidden" value={data.live.id} />
            <input name="config" type="hidden" value={JSON.stringify(draft)} />
            <StudioSections
              config={draft}
              initial={baseline}
              locale={locale}
              media={media}
              keys={fields}
              change={update}
            />
            {studio === "portrait" && (
              <button
                className="ui-button ui-button--outline"
                type="button"
                onClick={() =>
                  update({
                    ...draft,
                    portrait: structuredClone(baseline.portrait),
                  })
                }
              >
                {phrase(
                  locale,
                  "Restore branded placeholder in draft",
                  "استعادة البديل البصري في المسودة",
                  "Markalı yer tutucuyu taslağa geri yükle",
                )}
              </button>
            )}
            {!valid.success && (
              <div className="admin-feedback" role="status">
                <p>
                  {phrase(
                    locale,
                    "Some values need attention before saving.",
                    "تتطلب بعض القيم تعديلًا قبل الحفظ.",
                    "Kaydetmeden önce bazı değerleri düzeltin.",
                  )}
                </p>
                <ul>
                  {valid.issues.slice(0, 8).map((issue, index) => (
                    <li key={index}>
                      <bdi>{issue.path || "configuration"}</bdi>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </AdminForm>
        </section>
        <aside className="admin-card admin-studio-preview">
          <h2>
            {phrase(
              locale,
              "Draft preview",
              "معاينة المسودة",
              "Taslak önizlemesi",
            )}
          </h2>
          <div className="admin-field-grid">
            <label>
              {phrase(locale, "Language", "اللغة", "Dil")}
              <select
                value={previewLocale}
                onChange={(e) => setPreviewLocale(e.target.value as Locale)}
              >
                {Object.entries(locales).map(([key, info]) => (
                  <option key={key} value={key}>
                    {info.label}
                  </option>
                ))}
              </select>
            </label>
            {studio === "seo" && seo?.success ? (
              <label>
                {phrase(locale, "Page", "الصفحة", "Sayfa")}
                <select
                  value={previewRoute}
                  onChange={(e) => setPreviewRoute(e.target.value)}
                >
                  {seo.data.routes.map((page) => (
                    <option key={page.route}>{page.route}</option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                {studio === "appearance" && (
                  <label>
                    {phrase(locale, "Page", "الصفحة", "Sayfa")}
                    <select
                      value={previewPage}
                      onChange={(e) => setPreviewRoute(e.target.value)}
                    >
                      {appearancePages.map((key) => (
                        <option key={key} value={key}>
                          {studioLabel(locale, key)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  {phrase(locale, "Theme", "المظهر", "Tema")}
                  <select
                    value={previewTheme}
                    onChange={(e) =>
                      setPreviewTheme(
                        e.target.value === "light" ? "light" : "dark",
                      )
                    }
                  >
                    <option value="dark">{studioLabel(locale, "dark")}</option>
                    <option value="light">
                      {studioLabel(locale, "light")}
                    </option>
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={mobile}
                    onChange={(e) => setMobile(e.target.checked)}
                  />{" "}
                  {studioLabel(locale, "mobile")}
                </label>
              </>
            )}
          </div>
          {resolved && previewVisual && (
            <div
              className="admin-theme-sample"
              dir={locales[previewLocale].direction}
              lang={previewLocale}
              data-preview-mobile={mobile}
              style={
                {
                  ...appearanceCssVariables(resolved, previewTheme, {
                    key: previewPage,
                    locale: previewLocale,
                  }),
                  fontFamily: resolved.typography[previewLocale].body,
                  background: previewVisual.palette.page,
                  color: previewVisual.palette.text,
                  gap: previewVisual.layout.sectionPadding,
                } as CSSProperties
              }
            >
              {studio === "appearance" && (
                <EngineeringScene
                  page={previewPage}
                  preset={previewMotion.presets[previewPage]}
                  enabled={previewMotion.enabled}
                  simulateMobile={mobile}
                  local
                />
              )}
              <strong
                style={{
                  fontFamily: resolved.typography[previewLocale].heading,
                  fontSize: resolved.typography.scale.headingSize,
                }}
              >
                {phrase(
                  previewLocale,
                  "Engineering portfolio",
                  "الملف الهندسي",
                  "Mühendislik portföyü",
                )}
              </strong>
              {studio === "portrait" &&
                placement &&
                (resolved.portrait.placement === "hidden" ? (
                  <p>{phrase(locale, "Hidden", "مخفية", "Gizli")}</p>
                ) : (
                  <div className="admin-portrait-sample">
                    {photo?.width && photo.height ? (
                      <Image
                        src={`/api/owner/assets/${photo.id}`}
                        width={photo.width}
                        height={photo.height}
                        unoptimized
                        alt={resolved.portrait.altText?.[previewLocale] ?? ""}
                        style={{
                          objectPosition: `${placement.focalPoint.x}% ${placement.focalPoint.y}%`,
                          transform: `translate(${placement.offset.x}%, ${placement.offset.y}%) scale(${placement.scale})`,
                          opacity: placement.opacity,
                          filter: `drop-shadow(0 0 ${placement.glow * 24}px ${resolved.palettes[previewTheme].accent})`,
                          clipPath: `inset(${resolved.portrait.crop.y}% ${100 - resolved.portrait.crop.x - resolved.portrait.crop.width}% ${100 - resolved.portrait.crop.y - resolved.portrait.crop.height}% ${resolved.portrait.crop.x}%)`,
                        }}
                      />
                    ) : (
                      <Image
                        src="/brand/monogram.svg"
                        height={180}
                        width={180}
                        alt={phrase(
                          locale,
                          "Branded placeholder",
                          "البديل البصري للهوية",
                          "Markalı yer tutucu",
                        )}
                      />
                    )}
                  </div>
                ))}
              {studio === "appearance" && (
                <ol>
                  {resolved.home.sections
                    .filter(({ visible }) => visible)
                    .map(({ key }) => (
                      <li key={key}>{studioLabel(previewLocale, key)}</li>
                    ))}
                </ol>
              )}
              <div>
                <span className="ui-button">
                  {phrase(
                    previewLocale,
                    "View projects",
                    "عرض المشاريع",
                    "Projeleri görüntüle",
                  )}
                </span>
              </div>
            </div>
          )}
          {seo?.success && seoPage && (
            <div
              dir={locales[previewLocale].direction}
              lang={previewLocale}
              className="admin-card"
            >
              <p>
                <bdi>
                  {seo.data.indexingPolicy.verifiedDomain ?? "eng.BZ"} /{" "}
                  {previewLocale}
                  {seoPage.path}
                </bdi>
              </p>
              <strong>{seoPage.translations[previewLocale].title}</strong>
              <p>{seoPage.translations[previewLocale].description}</p>
            </div>
          )}
          <h3>
            {phrase(
              locale,
              "Sections changed from live",
              "الأقسام التي تختلف عن المنشور",
              "Yayımdan farklı bölümler",
            )}
          </h3>
          <p>
            {changes.length
              ? changes.map((key) => studioLabel(locale, key)).join(" · ")
              : phrase(
                  locale,
                  "No changes",
                  "لا توجد تغييرات",
                  "Değişiklik yok",
                )}
          </p>
        </aside>
      </div>
      <section className="admin-card">
        <h2>
          {phrase(
            locale,
            "Published configuration and versions",
            "الإعداد المنشور والإصدارات",
            "Yayımlanan yapılandırma ve sürümler",
          )}
        </h2>
        {dirty && (
          <p>
            {phrase(
              locale,
              "Save the draft to publish these edits.",
              "احفظ المسودة لنشر هذه التعديلات.",
              "Bu düzenlemeleri yayımlamak için taslağı kaydedin.",
            )}
          </p>
        )}
        {!dirty &&
          selected.status === "draft" &&
          operation(
            selected.id,
            "publish",
            phrase(
              locale,
              "Publish this draft",
              "نشر هذه المسودة",
              "Bu taslağı yayımla",
            ),
          )}
        <ul className="admin-activity">
          {data.versions.map((version) => (
            <li key={version.id}>
              <a
                className="ui-link"
                href={`${adminHref(locale, studio)}?revision=${version.id}`}
              >
                {phrase(locale, "Revision", "الإصدار", "Sürüm")}{" "}
                {version.revision}
              </a>
              <span>
                {version.id === data.live.id
                  ? phrase(locale, "Published", "منشور", "Yayında")
                  : version.status === "draft"
                    ? phrase(locale, "Draft", "مسودة", "Taslak")
                    : phrase(locale, "Archived", "مؤرشف", "Arşiv")}
              </span>
              {!dirty && version.status === "archived" && (
                <details>
                  <summary>
                    {phrase(
                      locale,
                      "Restore version",
                      "استعادة الإصدار",
                      "Sürümü geri yükle",
                    )}
                  </summary>
                  {operation(
                    version.id,
                    "restore",
                    phrase(
                      locale,
                      "Confirm restore and publish",
                      "تأكيد الاستعادة والنشر",
                      "Geri yüklemeyi ve yayını onayla",
                    ),
                  )}
                </details>
              )}
            </li>
          ))}
        </ul>
        <details>
          <summary>
            {phrase(
              locale,
              "Restore the approved baseline",
              "استعادة الإعداد المعتمد",
              "Onaylı temele dön",
            )}
          </summary>
          {operation(
            data.live.id,
            "baseline",
            phrase(
              locale,
              "Confirm baseline restore",
              "تأكيد استعادة الأساس",
              "Temeli geri yüklemeyi onayla",
            ),
          )}
        </details>
      </section>
    </>
  );
}

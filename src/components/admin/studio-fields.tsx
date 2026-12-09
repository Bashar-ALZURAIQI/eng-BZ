"use client";

import { useState } from "react";
import {
  approvedArabicFonts,
  approvedLatinFonts,
  appearancePages,
} from "../../lib/design/appearance";
import type { AdminReferences } from "../../lib/admin/editorial";
import { phrase } from "../../lib/admin/labels";
import { asObject, type StudioValue } from "../../lib/admin/studio";
import type { Locale } from "../../lib/locales";

const fieldLabels: Record<string, [string, string, string]> = {
  palettes: ["Palettes", "لوحات الألوان", "Paletler"],
  light: ["Light", "الفاتح", "Açık"],
  dark: ["Dark", "الداكن", "Koyu"],
  typography: ["Typography", "الخطوط", "Tipografi"],
  scale: ["Scale", "المقياس", "Ölçek"],
  layout: ["Layout", "التخطيط", "Düzen"],
  shape: ["Shape", "الأشكال", "Biçim"],
  header: ["Header", "الرأس", "Üst bilgi"],
  footer: ["Footer", "التذييل", "Alt bilgi"],
  internalPages: ["Internal pages", "الصفحات الداخلية", "İç sayfalar"],
  home: ["Homepage", "الرئيسية", "Ana sayfa"],
  featured: ["Featured records", "السجلات المميزة", "Öne çıkan kayıtlar"],
  brand: ["Brand assets", "أصول الهوية", "Marka varlıkları"],
  motion: ["Motion", "الحركة", "Hareket"],
  pageOverrides: [
    "Page overrides",
    "تخصيص الصفحات",
    "Sayfa geçersiz kılmaları",
  ],
  portrait: ["Portrait", "الصورة الشخصية", "Portre"],
  pages: ["Page visibility", "الرؤية حسب الصفحة", "Sayfa görünürlüğü"],
  crop: ["Crop", "الاقتصاص", "Kırpma"],
  desktop: ["Desktop", "سطح المكتب", "Masaüstü"],
  mobile: ["Mobile", "الهاتف", "Mobil"],
  focalPoint: ["Focal point", "النقطة البؤرية", "Odak noktası"],
  offset: ["Offset", "الإزاحة", "Konum kaydırma"],
  opacity: ["Opacity", "التعتيم", "Opaklık"],
  glow: ["Glow", "التوهج", "Parlama"],
  altText: ["Alternative text", "النص البديل", "Alternatif metin"],
  mediaId: ["Approved derivative", "النسخة المشتقة المعتمدة", "Onaylı türev"],
  indexingPolicy: ["Indexing policy", "سياسة الفهرسة", "Dizine ekleme ilkesi"],
  identity: ["Identity", "الهوية", "Kimlik"],
  siteDefaults: [
    "Site defaults",
    "إعدادات الموقع الافتراضية",
    "Site varsayılanları",
  ],
  routes: ["Page metadata", "بيانات الصفحات", "Sayfa meta verileri"],
  redirects: ["Redirects", "إعادات التوجيه", "Yönlendirmeler"],
  translations: ["Translations", "الترجمات", "Çeviriler"],
  description: ["Description", "الوصف", "Açıklama"],
  title: ["Title", "العنوان", "Başlık"],
  accent: ["Accent", "اللون المميز", "Vurgu"],
  sourcePath: ["Source path", "المسار المصدر", "Kaynak yol"],
  targetPath: ["Target path", "المسار الهدف", "Hedef yol"],
  en: ["English", "الإنجليزية", "İngilizce"],
  ar: ["Arabic", "العربية", "Arapça"],
  tr: ["Turkish", "التركية", "Türkçe"],
};

export function studioLabel(locale: Locale, key: string) {
  const found = fieldLabels[key];
  return found
    ? phrase(locale, ...found)
    : key
        .replace(/([A-Z])/g, " $1")
        .replace(/^./, (first) => first.toUpperCase());
}

const choices: Record<string, readonly (string | number)[]> = {
  defaultTheme: ["system", "dark", "light"],
  density: ["compact", "comfortable", "spacious"],
  cardVariant: ["editorial", "compact", "technical"],
  gridVariant: ["asymmetric", "balanced", "compact"],
  shadow: ["none", "panel", "glow"],
  headingWeight: [500, 600, 700],
  bodyWeight: [400, 500],
  preference: ["system", "reduced", "full", "off"],
  intensity: ["low", "medium", "high"],
  placement: ["hero", "about", "hidden"],
  appearance: ["branded", "derivative"],
  backgroundTreatment: ["none", "subtle-vignette", "removed-bg-blend"],
  entrance: ["none", "fade", "reveal"],
  environment: ["development", "preview", "staging", "production"],
  statusCode: [301, 308],
  page: appearancePages,
  locale: ["all", "en", "ar", "tr"],
  theme: ["all", "light", "dark"],
};
const effects = [
  "stage",
  "reveal",
  "flow",
  "grid",
  "circuits",
  "pulses",
  "binary",
  "code",
  "particles",
  "depth",
];
const fixed = new Set([
  "schemaVersion",
  "baseline",
  "origin",
  "brand",
  "twitterCard",
  "route",
  "allowIndexing",
  "searchConsoleVerified",
  "bingVerified",
]);

function template(key: string): StudioValue {
  if (key === "redirects")
    return {
      sourcePath: "/old-path",
      targetPath: "/en",
      statusCode: 301,
      active: false,
    };
  if (key === "pageOverrides")
    return {
      page: "home",
      locale: "all",
      theme: "all",
      visible: true,
      palette: { accent: "#d4af37" },
      layout: { density: "comfortable" },
    };
  return "";
}

export function StudioField({
  name,
  value,
  path,
  locale,
  media,
  change,
  reset,
}: {
  name: string;
  value: StudioValue;
  path: string[];
  locale: Locale;
  media: AdminReferences["media"];
  change: (value: StudioValue) => void;
  reset?: () => void;
}) {
  const full = [...path, name];
  const key = full.join(".");
  const label = studioLabel(locale, name);
  const language = ["en", "ar", "tr"].includes(name) ? name : undefined;
  if (key === "portrait.altText" && value === null)
    value = { en: "", ar: "", tr: "" };
  if (Array.isArray(value)) {
    const items = value;
    if (key === "motion.effects")
      return (
        <fieldset className="admin-card">
          <legend>{label}</legend>
          <div className="admin-inline">
            {effects.map((effect) => (
              <label key={effect}>
                <input
                  type="checkbox"
                  checked={items.includes(effect)}
                  onChange={(e) =>
                    change(
                      e.target.checked
                        ? [...items, effect]
                        : items.filter((item) => item !== effect),
                    )
                  }
                />{" "}
                {studioLabel(locale, effect)}
              </label>
            ))}
          </div>
        </fieldset>
      );
    const stable = name === "routes" || key === "home.sections";
    return (
      <fieldset className="admin-card">
        <legend>{label}</legend>
        {items.map((entry, index) => (
          <div className="admin-card" key={index}>
            <StudioField
              name={String(index + 1)}
              value={entry}
              path={full}
              locale={locale}
              media={media}
              change={(next) =>
                change(items.map((item, i) => (i === index ? next : item)))
              }
            />
            <div className="admin-inline">
              {name !== "routes" && (
                <>
                  <button
                    type="button"
                    className="ui-button ui-button--outline"
                    disabled={index === 0}
                    onClick={() => {
                      const next = [...items];
                      [next[index - 1], next[index]] = [
                        next[index],
                        next[index - 1],
                      ];
                      change(next);
                    }}
                  >
                    {phrase(locale, "Move up", "نقل لأعلى", "Yukarı taşı")}
                  </button>
                  <button
                    type="button"
                    className="ui-button ui-button--outline"
                    disabled={index === items.length - 1}
                    onClick={() => {
                      const next = [...items];
                      [next[index + 1], next[index]] = [
                        next[index],
                        next[index + 1],
                      ];
                      change(next);
                    }}
                  >
                    {phrase(locale, "Move down", "نقل لأسفل", "Aşağı taşı")}
                  </button>
                </>
              )}
              {!stable && (
                <button
                  type="button"
                  className="ui-button ui-button--outline"
                  onClick={() => change(items.filter((_, i) => i !== index))}
                >
                  {phrase(locale, "Remove", "إزالة", "Kaldır")}
                </button>
              )}
            </div>
          </div>
        ))}
        {!stable && (
          <button
            type="button"
            className="ui-button ui-button--outline"
            onClick={() => change([...items, template(name)])}
          >
            {phrase(locale, "Add entry", "إضافة عنصر", "Girdi ekle")}
          </button>
        )}
      </fieldset>
    );
  }
  if (value !== null && typeof value === "object")
    return (
      <fieldset
        className="admin-card"
        lang={language}
        dir={language === "ar" ? "rtl" : language ? "ltr" : undefined}
      >
        <legend>{label}</legend>
        {Object.entries(value).map(([child, next]) => (
          <StudioField
            key={child}
            name={child}
            value={next}
            path={full}
            locale={locale}
            media={media}
            change={(updated) =>
              change({ ...asObject(value), [child]: updated })
            }
          />
        ))}
      </fieldset>
    );
  if (fixed.has(name) || (name === "key" && path[0] === "home"))
    return (
      <p>
        <strong>{label}</strong> <bdi>{String(value)}</bdi>
      </p>
    );
  if (name === "mediaId")
    return (
      <label>
        {label}
        <select
          value={String(value ?? "")}
          onChange={(e) => change(e.target.value || null)}
        >
          <option value="">
            {phrase(
              locale,
              "No image selected",
              "دون صورة",
              "Görsel seçilmedi",
            )}
          </option>
          {media
            .filter((item) => item.kind === "portrait" && item.derivative)
            .map((item) => (
              <option key={item.id} value={item.id}>
                {item.width} × {item.height} · {item.id.slice(0, 8)}
              </option>
            ))}
        </select>
      </label>
    );
  if (typeof value === "boolean")
    return (
      <label>
        <input
          type="checkbox"
          checked={value}
          onChange={(e) => change(e.target.checked)}
        />{" "}
        {label}
      </label>
    );
  const options =
    path[0] === "typography" && ["en", "ar", "tr"].includes(path[1])
      ? path[1] === "ar"
        ? approvedArabicFonts
        : approvedLatinFonts
      : choices[name];
  const input = options ? (
    <select
      value={String(value ?? "")}
      onChange={(e) =>
        change(
          typeof value === "number" ? Number(e.target.value) : e.target.value,
        )
      }
    >
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  ) : typeof value === "number" ? (
    <input
      type="number"
      step="any"
      value={value}
      onChange={(e) => change(Number(e.target.value))}
    />
  ) : typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? (
    <div className="admin-inline">
      <input
        aria-label={label}
        type="color"
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      <code>{value}</code>
    </div>
  ) : (
    <input
      value={String(value ?? "")}
      dir={/(path|url|domain)/i.test(name) ? "ltr" : undefined}
      onChange={(e) =>
        change(
          name === "verifiedDomain" && e.target.value === ""
            ? null
            : e.target.value,
        )
      }
    />
  );
  return (
    <div>
      <label>
        {label}
        {input}
      </label>
      {reset && (
        <button type="button" className="ui-link" onClick={reset}>
          {phrase(locale, "Reset field", "إعادة الحقل", "Alanı sıfırla")}
        </button>
      )}
    </div>
  );
}

export function StudioSections({
  config,
  initial,
  locale,
  media,
  keys,
  change,
}: {
  config: Record<string, StudioValue>;
  initial: Record<string, StudioValue>;
  locale: Locale;
  media: AdminReferences["media"];
  keys: string[];
  change: (value: Record<string, StudioValue>) => void;
}) {
  const [selected, setSelected] = useState(keys[0]);
  return (
    <>
      <label>
        {phrase(locale, "Settings section", "قسم الإعدادات", "Ayar bölümü")}
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          {keys.map((key) => (
            <option value={key} key={key}>
              {studioLabel(locale, key)}
            </option>
          ))}
        </select>
      </label>
      {selected && (
        <>
          <button
            type="button"
            className="ui-button ui-button--outline"
            onClick={() =>
              change({
                ...config,
                [selected]: structuredClone(initial[selected]),
              })
            }
          >
            {phrase(
              locale,
              "Reset this section",
              "إعادة هذا القسم",
              "Bu bölümü sıfırla",
            )}
          </button>
          <StudioField
            name={selected}
            value={config[selected]}
            path={[]}
            locale={locale}
            media={media}
            change={(next) => change({ ...config, [selected]: next })}
            reset={() => change({ ...config, [selected]: initial[selected] })}
          />
        </>
      )}
    </>
  );
}

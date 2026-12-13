"use client";

import { useState } from "react";
import {
  approvedArabicFonts,
  approvedLatinFonts,
  appearancePages,
  defaultAppearanceConfig,
} from "../../lib/design/appearance";
import { socialImages } from "../../lib/design/brand-assets";
import type { AdminReferences } from "../../lib/admin/editorial";
import { phrase } from "../../lib/admin/labels";
import { asObject, type StudioValue } from "../../lib/admin/studio";
import type { Locale } from "../../lib/locales";

const fieldLabels: Record<string, [string, string, string]> = {
  schemaVersion: ["Schema version", "إصدار المخطط", "Şema sürümü"],
  baseline: [
    "Recovery baseline",
    "خط الأساس للاستعادة",
    "Kurtarma temel çizgisi",
  ],
  defaultTheme: ["Default theme", "السمة الافتراضية", "Varsayılan tema"],
  palettes: ["Palettes", "لوحات الألوان", "Paletler"],
  light: ["Light", "الفاتح", "Açık"],
  dark: ["Dark", "الداكن", "Koyu"],
  typography: ["Typography", "الخطوط", "Tipografi"],
  heading: ["Heading", "العناوين", "Başlık"],
  body: ["Body text", "النص الأساسي", "Gövde metni"],
  scale: ["Scale", "المقياس", "Ölçek"],
  baseSize: ["Base text size", "حجم النص الأساسي", "Temel metin boyutu"],
  headingSize: [
    "Page heading size",
    "حجم عنوان الصفحة",
    "Sayfa başlığı boyutu",
  ],
  ratio: ["Type scale ratio", "نسبة مقياس الخط", "Yazı ölçeği oranı"],
  bodyLineHeight: [
    "Body line height",
    "ارتفاع سطر النص",
    "Gövde satır yüksekliği",
  ],
  headingLineHeight: [
    "Heading line height",
    "ارتفاع سطر العنوان",
    "Başlık satır yüksekliği",
  ],
  headingWeight: ["Heading weight", "سماكة العناوين", "Başlık kalınlığı"],
  bodyWeight: ["Body weight", "سماكة النص", "Gövde kalınlığı"],
  letterSpacing: ["Letter spacing", "تباعد الحروف", "Harf aralığı"],
  layout: ["Layout", "التخطيط", "Düzen"],
  contentWidth: ["Content width", "عرض المحتوى", "İçerik genişliği"],
  readingWidth: ["Reading width", "عرض القراءة", "Okuma genişliği"],
  gutter: ["Page gutter", "هامش الصفحة", "Sayfa kenar boşluğu"],
  sectionSpacing: ["Section spacing", "المسافة بين الأقسام", "Bölüm aralığı"],
  sectionPadding: ["Section padding", "حشو القسم", "Bölüm iç boşluğu"],
  density: ["Content density", "كثافة المحتوى", "İçerik yoğunluğu"],
  cardVariant: ["Card style", "نمط البطاقات", "Kart stili"],
  gridVariant: ["Grid layout", "تخطيط الشبكة", "Izgara düzeni"],
  page: ["Page", "الصفحة", "Sayfa"],
  theme: ["Theme", "السمة", "Tema"],
  locale: ["Language", "اللغة", "Dil"],
  surface: ["Surface", "السطح", "Yüzey"],
  surfaceAlt: ["Alternate surface", "السطح البديل", "Alternatif yüzey"],
  card: ["Card", "البطاقة", "Kart"],
  text: ["Body text", "النص الأساسي", "Gövde metni"],
  muted: ["Muted text", "النص الثانوي", "İkincil metin"],
  border: ["Border", "الحدود", "Kenarlık"],
  divider: ["Divider", "الفاصل", "Ayırıcı"],
  link: ["Links", "الروابط", "Bağlantılar"],
  focus: ["Focus indicator", "مؤشر التركيز", "Odak göstergesi"],
  primary: ["Primary color", "اللون الأساسي", "Birincil renk"],
  secondary: ["Secondary color", "اللون الثانوي", "İkincil renk"],
  action: ["Action color", "لون الإجراء", "Eylem rengi"],
  actionText: ["Action text", "نص الإجراء", "Eylem metni"],
  effectPrimary: [
    "Primary effect color",
    "لون التأثير الأساسي",
    "Birincil efekt rengi",
  ],
  effectSecondary: [
    "Secondary effect color",
    "لون التأثير الثانوي",
    "İkincil efekt rengi",
  ],
  shape: ["Shape", "الأشكال", "Biçim"],
  controlRadius: [
    "Control corner radius",
    "استدارة عناصر التحكم",
    "Denetim köşe yarıçapı",
  ],
  panelRadius: [
    "Panel corner radius",
    "استدارة اللوحات",
    "Panel köşe yarıçapı",
  ],
  borderWidth: ["Border width", "سُمك الحدود", "Kenarlık kalınlığı"],
  shadow: ["Shadow style", "نمط الظل", "Gölge stili"],
  header: ["Header", "الرأس", "Üst bilgi"],
  sticky: ["Sticky header", "تثبيت الرأس", "Üst bilgiyi sabitle"],
  compact: ["Compact header", "رأس مدمج", "Kompakt üst bilgi"],
  showMotionControl: [
    "Show motion control",
    "إظهار تحكم الحركة",
    "Hareket denetimini göster",
  ],
  footer: ["Footer", "التذييل", "Alt bilgi"],
  grouped: [
    "Grouped footer links",
    "تجميع روابط التذييل",
    "Alt bilgi bağlantılarını grupla",
  ],
  showTagline: ["Show tagline", "إظهار العبارة التعريفية", "Sloganı göster"],
  internalPages: ["Internal pages", "الصفحات الداخلية", "İç sayfalar"],
  compactHeader: [
    "Compact internal-page header",
    "رأس مدمج للصفحات الداخلية",
    "İç sayfalarda kompakt üst bilgi",
  ],
  breadcrumbs: [
    "Show breadcrumbs",
    "إظهار مسار التنقل",
    "İçerik yolunu göster",
  ],
  readingRail: [
    "Reading-width layout",
    "تخطيط بعرض القراءة",
    "Okuma genişliğinde düzen",
  ],
  home: ["Homepage", "الرئيسية", "Ana sayfa"],
  about: ["About", "نبذة", "Hakkında"],
  journey: ["Journey", "المسيرة", "Yolculuk"],
  contact: ["Contact", "التواصل", "İletişim"],
  professional: ["Professional profile", "الملف المهني", "Profesyonel profil"],
  academic: ["Academic profile", "الملف الأكاديمي", "Akademik profil"],
  cv: ["CV", "السيرة الذاتية", "Özgeçmiş"],
  seo: ["SEO settings", "إعدادات تحسين الظهور", "SEO ayarları"],
  sections: [
    "Homepage sections",
    "أقسام الصفحة الرئيسية",
    "Ana sayfa bölümleri",
  ],
  visible: ["Visible", "ظاهر", "Görünür"],
  key: ["Section", "القسم", "Bölüm"],
  featured: ["Featured records", "السجلات المميزة", "Öne çıkan kayıtlar"],
  projects: ["Projects", "المشاريع", "Projeler"],
  research: ["Research", "البحث", "Araştırma"],
  credentials: ["Credentials", "الشهادات", "Belgeler"],
  brand: ["Brand assets", "أصول الهوية", "Marka varlıkları"],
  wordmarkLight: [
    "Light wordmark",
    "الشعار النصي للوضع الفاتح",
    "Açık tema yazı logosu",
  ],
  wordmarkDark: [
    "Dark wordmark",
    "الشعار النصي للوضع الداكن",
    "Koyu tema yazı logosu",
  ],
  monogram: ["Monogram", "الشعار المختصر", "Monogram"],
  favicon: ["Favicon", "أيقونة الموقع", "Site simgesi"],
  socialImage: [
    "Social preview image",
    "صورة معاينة المشاركة",
    "Sosyal paylaşım görseli",
  ],
  motion: ["Motion", "الحركة", "Hareket"],
  preference: ["Motion preference", "تفضيل الحركة", "Hareket tercihi"],
  intensity: ["Motion intensity", "شدة الحركة", "Hareket yoğunluğu"],
  animationDuration: ["Animation duration", "مدة الحركة", "Animasyon süresi"],
  ambientIllumination: [
    "Ambient illumination",
    "الإضاءة المحيطية",
    "Ortam aydınlatması",
  ],
  engineeringRings: [
    "Engineering rings",
    "الحلقات الهندسية",
    "Mühendislik halkaları",
  ],
  backgroundGeometry: [
    "Background geometry",
    "هندسة الخلفية",
    "Arka plan geometrisi",
  ],
  particles: ["Particles", "الجسيمات", "Parçacıklar"],
  enabled: ["Enabled", "مفعّل", "Etkin"],
  maxCount: ["Particle limit", "حد الجسيمات", "Parçacık sınırı"],
  effects: ["Motion effects", "تأثيرات الحركة", "Hareket efektleri"],
  stage: ["Stage illumination", "إضاءة المشهد", "Sahne aydınlatması"],
  reveal: ["Reveal animation", "حركة الظهور", "Belirme animasyonu"],
  flow: ["Pointer flow", "تدفق المؤشر", "İşaretçi akışı"],
  grid: ["Grid", "الشبكة", "Izgara"],
  circuits: ["Circuits", "الدوائر", "Devreler"],
  pulses: ["Pulses", "النبضات", "Darbeler"],
  binary: ["Binary display", "العرض الثنائي", "İkili gösterim"],
  code: ["Code display", "عرض الشيفرة", "Kod gösterimi"],
  depth: ["Depth effect", "تأثير العمق", "Derinlik efekti"],
  pageOverrides: [
    "Page overrides",
    "تخصيص الصفحات",
    "Sayfa geçersiz kılmaları",
  ],
  portrait: ["Portrait", "الصورة الشخصية", "Portre"],
  placement: ["Portrait placement", "موضع الصورة", "Portre konumu"],
  appearance: ["Portrait appearance", "مظهر الصورة", "Portre görünümü"],
  pages: ["Page visibility", "الرؤية حسب الصفحة", "Sayfa görünürlüğü"],
  crop: ["Crop", "الاقتصاص", "Kırpma"],
  x: ["Horizontal position", "الموضع الأفقي", "Yatay konum"],
  y: ["Vertical position", "الموضع العمودي", "Dikey konum"],
  width: ["Width", "العرض", "Genişlik"],
  height: ["Height", "الارتفاع", "Yükseklik"],
  desktop: ["Desktop", "سطح المكتب", "Masaüstü"],
  mobile: ["Mobile", "الهاتف", "Mobil"],
  focalPoint: ["Focal point", "النقطة البؤرية", "Odak noktası"],
  offset: ["Offset", "الإزاحة", "Konum kaydırma"],
  opacity: ["Opacity", "التعتيم", "Opaklık"],
  glow: ["Glow", "التوهج", "Parlama"],
  backgroundTreatment: [
    "Background treatment",
    "معالجة الخلفية",
    "Arka plan işlemi",
  ],
  backgroundRemoved: [
    "Background removed",
    "إزالة الخلفية",
    "Arka plan kaldırıldı",
  ],
  rings: ["Rings", "الحلقات", "Halkalar"],
  parallax: ["Parallax", "المنظور الحركي", "Paralaks"],
  entrance: ["Entrance animation", "حركة الدخول", "Giriş animasyonu"],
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
  active: ["Active", "نشط", "Etkin"],
  status: ["Status", "الحالة", "Durum"],
  statusCode: ["Redirect status", "حالة إعادة التوجيه", "Yönlendirme durumu"],
  environment: ["Environment", "البيئة", "Ortam"],
  verifiedDomain: ["Verified domain", "النطاق المعتمد", "Doğrulanmış alan adı"],
  institution: ["Institution", "المؤسسة التعليمية", "Kurum"],
  alternateSpellings: [
    "Alternate spellings",
    "الصيغ الإملائية البديلة",
    "Alternatif yazımlar",
  ],
  sameAs: [
    "Verified profile links",
    "روابط الملفات المعتمدة",
    "Onaylı profil bağlantıları",
  ],
  titleTemplate: [
    "Page title template",
    "قالب عنوان الصفحة",
    "Sayfa başlığı şablonu",
  ],
  defaultDescription: [
    "Default description",
    "الوصف الافتراضي",
    "Varsayılan açıklama",
  ],
  twitterCard: [
    "Social card format",
    "تنسيق بطاقة المشاركة",
    "Sosyal kart biçimi",
  ],
  path: ["Page path", "مسار الصفحة", "Sayfa yolu"],
  indexable: ["Eligible for indexing", "مؤهل للفهرسة", "Dizine eklenebilir"],
  sitemapEligible: [
    "Include in sitemap",
    "إدراج في خريطة الموقع",
    "Site haritasına ekle",
  ],
  origin: ["Content source", "مصدر المحتوى", "İçerik kaynağı"],
  summary: ["Summary card", "بطاقة موجزة", "Özet kartı"],
  summary_large_image: [
    "Large-image summary card",
    "بطاقة موجزة بصورة كبيرة",
    "Büyük görselli özet kartı",
  ],
  canonicalNames: [
    "Canonical site name",
    "الاسم الأساسي للموقع",
    "Birincil site adı",
  ],
  allowIndexing: [
    "Allow indexing",
    "السماح بالفهرسة",
    "Dizine eklemeye izin ver",
  ],
  searchConsoleVerified: [
    "Search Console verified",
    "تم التحقق من Search Console",
    "Search Console doğrulandı",
  ],
  bingVerified: ["Bing verified", "تم التحقق من Bing", "Bing doğrulandı"],
  name: ["Name", "الاسم", "Ad"],
  id: ["Identifier", "المعرّف", "Tanımlayıcı"],
  roleLabel: ["Role label", "مسمى الدور", "Rol etiketi"],
  source: ["Source", "المصدر", "Kaynak"],
  target: ["Target", "الوجهة", "Hedef"],
  route: ["Route", "المسار", "Rota"],
  metadata: ["Metadata", "البيانات الوصفية", "Üst veriler"],
  indexing: ["Indexing", "الفهرسة", "Dizine ekleme"],
  all: ["All", "الكل", "Tümü"],
  system: ["System", "النظام", "Sistem"],
  full: ["Full motion", "حركة كاملة", "Tam hareket"],
  reduced: ["Reduced motion", "حركة مخفّضة", "Azaltılmış hareket"],
  off: ["Off", "متوقف", "Kapalı"],
  low: ["Low", "منخفض", "Düşük"],
  medium: ["Medium", "متوسط", "Orta"],
  high: ["High", "مرتفع", "Yüksek"],
  hero: ["Homepage hero", "واجهة الصفحة الرئيسية", "Ana sayfa kahraman alanı"],
  hidden: ["Hidden", "مخفي", "Gizli"],
  branded: [
    "Branded placeholder",
    "عنصر نائب يحمل الهوية",
    "Markalı yer tutucu",
  ],
  derivative: ["Approved derivative", "نسخة مشتقة معتمدة", "Onaylı türev"],
  none: ["None", "بلا", "Yok"],
  panel: ["Panel", "لوحة", "Panel"],
  comfortable: ["Comfortable", "مريح", "Rahat"],
  spacious: ["Spacious", "واسع", "Geniş"],
  editorial: ["Editorial", "تحريري", "Editoryal"],
  technical: ["Technical", "تقني", "Teknik"],
  asymmetric: ["Asymmetric", "غير متماثل", "Asimetrik"],
  balanced: ["Balanced", "متوازن", "Dengeli"],
  "subtle-vignette": [
    "Subtle vignette",
    "تدرج محيطي خفيف",
    "Hafif kenar gölgesi",
  ],
  "removed-bg-blend": [
    "Blend with removed background",
    "دمج مع الخلفية المزالة",
    "Kaldırılmış arka planla harmanla",
  ],
  fade: ["Fade", "تلاشي", "Solma"],
  "phase-03.3": [
    "Phase 03.3 baseline",
    "خط أساس المرحلة 03.3",
    "03.3 aşaması temel çizgisi",
  ],
  "data-structures": ["Data structures", "هياكل البيانات", "Veri yapıları"],
  "software-systems": [
    "Software systems",
    "أنظمة البرمجيات",
    "Yazılım sistemleri",
  ],
  "artificial-intelligence": [
    "Artificial intelligence",
    "الذكاء الاصطناعي",
    "Yapay zekâ",
  ],
  "web-platform": ["Web platform", "منصة الويب", "Web platformu"],
  "/brand/wordmark-light.svg": [
    "Light wordmark",
    "الشعار النصي للوضع الفاتح",
    "Açık tema yazı logosu",
  ],
  "/brand/wordmark-dark.svg": [
    "Dark wordmark",
    "الشعار النصي للوضع الداكن",
    "Koyu tema yazı logosu",
  ],
  "/brand/wordmark-mono.svg": [
    "Monochrome wordmark",
    "الشعار النصي أحادي اللون",
    "Tek renkli yazı logosu",
  ],
  "/brand/monogram.svg": ["Monogram", "الشعار المختصر", "Monogram"],
  "/brand/favicon.svg": [
    "Approved favicon",
    "أيقونة الموقع المعتمدة",
    "Onaylı site simgesi",
  ],
  "/social-preview": [
    "Social preview",
    "معاينة المشاركة",
    "Sosyal paylaşım önizlemesi",
  ],
  automatic: ["Baseline", "الأساس المعتمد", "Temel ayar"],
  enabledValue: ["Enabled", "مفعّل", "Etkin"],
  disabledValue: ["Disabled", "معطّل", "Devre dışı"],
  en: ["English", "الإنجليزية", "İngilizce"],
  ar: ["Arabic", "العربية", "Arapça"],
  tr: ["Turkish", "التركية", "Türkçe"],
};

export function studioLabel(locale: Locale, key: string) {
  if (/^\d+$/.test(key))
    return phrase(locale, `Entry ${key}`, `العنصر ${key}`, `Öğe ${key}`);
  const found = fieldLabels[key];
  return found
    ? phrase(locale, ...found)
    : locale === "en"
      ? key
          .replace(/([A-Z])/g, " $1")
          .replace(/^./, (first) => first.toUpperCase())
      : phrase(locale, "Additional setting", "إعداد إضافي", "Ek ayar");
}

const choices: Record<string, readonly (string | number)[]> = {
  wordmarkLight: ["/brand/wordmark-light.svg", "/brand/wordmark-mono.svg"],
  wordmarkDark: ["/brand/wordmark-dark.svg", "/brand/wordmark-mono.svg"],
  monogram: ["/brand/monogram.svg", "/brand/wordmark-mono.svg"],
  favicon: ["/brand/favicon.svg"],
  socialImage: socialImages,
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
] as const;
const numericRanges: Record<
  string,
  { min: number; max: number; step: number }
> = {
  "typography.scale.ratio": { min: 1.1, max: 1.35, step: 0.01 },
  "typography.scale.bodyLineHeight": { min: 1.4, max: 2, step: 0.05 },
  "typography.scale.headingLineHeight": { min: 1, max: 1.5, step: 0.05 },
  "motion.animationDuration": { min: 0.4, max: 1.5, step: 0.05 },
  "motion.ambientIllumination": { min: 0, max: 1, step: 0.01 },
  "motion.particles.maxCount": { min: 0, max: 32, step: 1 },
  "portrait.crop.x": { min: 0, max: 100, step: 1 },
  "portrait.crop.y": { min: 0, max: 100, step: 1 },
  "portrait.crop.width": { min: 10, max: 100, step: 1 },
  "portrait.crop.height": { min: 10, max: 100, step: 1 },
  "portrait.desktop.focalPoint.x": { min: 0, max: 100, step: 1 },
  "portrait.desktop.focalPoint.y": { min: 0, max: 100, step: 1 },
  "portrait.mobile.focalPoint.x": { min: 0, max: 100, step: 1 },
  "portrait.mobile.focalPoint.y": { min: 0, max: 100, step: 1 },
  "portrait.desktop.offset.x": { min: -40, max: 40, step: 1 },
  "portrait.desktop.offset.y": { min: -40, max: 40, step: 1 },
  "portrait.mobile.offset.x": { min: -40, max: 40, step: 1 },
  "portrait.mobile.offset.y": { min: -40, max: 40, step: 1 },
  "portrait.desktop.scale": { min: 0.75, max: 1.5, step: 0.01 },
  "portrait.mobile.scale": { min: 0.75, max: 1.5, step: 0.01 },
  "portrait.desktop.opacity": { min: 0.4, max: 1, step: 0.01 },
  "portrait.mobile.opacity": { min: 0.4, max: 1, step: 0.01 },
  "portrait.desktop.glow": { min: 0, max: 1, step: 0.01 },
  "portrait.mobile.glow": { min: 0, max: 1, step: 0.01 },
};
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
  original,
  path,
  locale,
  media,
  change,
  resetText,
}: {
  name: string;
  value: StudioValue;
  original?: StudioValue;
  path: string[];
  locale: Locale;
  media: AdminReferences["media"];
  change: (value: StudioValue) => void;
  resetText?: string;
}) {
  const full = [...path, name];
  const key = full.join(".");
  const label = studioLabel(locale, name);
  const controlId = `studio-field-${key.replace(/\./g, "-")}`;
  const resetControl =
    original !== undefined ? (
      <button
        type="button"
        className="ui-link admin-field-reset"
        aria-label={
          resetText ??
          phrase(
            locale,
            `Reset ${label}`,
            `إعادة ضبط ${label}`,
            `${label} alanını sıfırla`,
          )
        }
        onClick={() => change(structuredClone(original))}
      >
        {resetText ?? phrase(locale, "Reset", "إعادة ضبط", "Sıfırla")}
      </button>
    ) : null;
  const language = ["en", "ar", "tr"].includes(name) ? name : undefined;
  const seoLanguage =
    language && ["identity", "siteDefaults", "routes"].includes(path[0])
      ? language
      : undefined;
  const fieldValue =
    key === "portrait.altText" && value === null
      ? { en: "", ar: "", tr: "" }
      : value;
  if (Array.isArray(fieldValue)) {
    const items = fieldValue;
    if (key === "motion.effects")
      return (
        <fieldset className="admin-card">
          <legend>{label}</legend>
          {resetControl}
          <div className="admin-field-grid">
            {effects.map((effect) => {
              const baseline =
                defaultAppearanceConfig.motion.effects.includes(effect);
              const enabled = items.includes(`+${effect}`)
                ? true
                : items.includes(`!${effect}`)
                  ? false
                  : items.includes(effect) === baseline
                    ? undefined
                    : items.includes(effect);
              const selection =
                enabled === undefined
                  ? "automatic"
                  : enabled
                    ? "enabledValue"
                    : "disabledValue";
              const effectId = `${controlId}-${effect}`;
              return (
                <div key={effect}>
                  <label htmlFor={effectId}>
                    {studioLabel(locale, effect)}
                  </label>
                  <select
                    id={effectId}
                    value={selection}
                    onChange={(event) => {
                      const selected = event.target.value;
                      const next = items.filter(
                        (item) =>
                          item !== effect &&
                          item !== `+${effect}` &&
                          item !== `!${effect}`,
                      );
                      if (selected === "automatic" && baseline)
                        next.push(effect);
                      if (selected === "enabledValue") next.push(`+${effect}`);
                      if (selected === "disabledValue") next.push(`!${effect}`);
                      change(next);
                    }}
                  >
                    <option value="automatic">
                      {phrase(
                        locale,
                        "Baseline",
                        "الأساس المعتمد",
                        "Temel ayar",
                      )}
                    </option>
                    <option value="enabledValue">
                      {phrase(locale, "Enabled", "مفعّل", "Etkin")}
                    </option>
                    <option value="disabledValue">
                      {phrase(locale, "Disabled", "معطّل", "Devre dışı")}
                    </option>
                  </select>
                </div>
              );
            })}
          </div>
        </fieldset>
      );
    const stable = name === "routes" || key === "home.sections";
    return (
      <fieldset className="admin-card">
        <legend>{label}</legend>
        {resetControl}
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
  if (fieldValue !== null && typeof fieldValue === "object")
    return (
      <fieldset
        className="admin-card"
        lang={language}
        dir={language === "ar" ? "rtl" : language ? "ltr" : undefined}
      >
        <legend>{label}</legend>
        {resetControl}
        {Object.entries(fieldValue).map(([child, next]) => {
          if (next === undefined) return null;
          const originalObject =
            original === undefined ? {} : asObject(original);
          const originalChild = originalObject[child];
          return (
            <StudioField
              key={child}
              name={child}
              value={next}
              {...(originalChild === undefined
                ? {}
                : { original: originalChild })}
              path={full}
              locale={locale}
              media={media}
              change={(updated) =>
                change({ ...asObject(fieldValue), [child]: updated })
              }
            />
          );
        })}
      </fieldset>
    );
  if (fixed.has(name) || (name === "key" && path[0] === "home"))
    return (
      <p>
        <strong>{label}</strong> <bdi>{String(fieldValue)}</bdi>
      </p>
    );
  if (name === "mediaId")
    return (
      <>
        <label htmlFor={controlId}>{label}</label>
        <select
          id={controlId}
          value={String(fieldValue ?? "")}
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
        {resetControl}
      </>
    );
  if (/^pageOverrides\.\d+\.visible$/.test(key))
    return (
      <p className="admin-note">
        <strong>{label}</strong>{" "}
        {phrase(
          locale,
          "Public routes stay available; this setting cannot hide a page.",
          "تبقى المسارات العامة متاحة؛ لا يمكن لهذا الإعداد إخفاء صفحة.",
          "Herkese açık rotalar kullanılabilir kalır; bu ayar bir sayfayı gizleyemez.",
        )}
      </p>
    );
  if (key === "portrait.pages.cv")
    return (
      <p className="admin-note">
        <strong>{label}</strong>{" "}
        {phrase(
          locale,
          "Future audience-page consumers are deferred to Phase 07.",
          "تُرحّل مستهلكات صفحات الجمهور المستقبلية إلى المرحلة 07.",
          "Gelecekteki hedef kitle sayfalarının tüketicileri 07. aşamaya ertelenmiştir.",
        )}
      </p>
    );
  if (typeof fieldValue === "boolean")
    return (
      <>
        <label>
          <input
            type="checkbox"
            checked={fieldValue}
            onChange={(e) => change(e.target.checked)}
          />{" "}
          {label}
        </label>
        {resetControl}
      </>
    );
  const options =
    path[0] === "typography" && ["en", "ar", "tr"].includes(path[1])
      ? path[1] === "ar"
        ? approvedArabicFonts
        : approvedLatinFonts
      : choices[name];
  const range = numericRanges[key];
  const input = options ? (
    <select
      id={controlId}
      value={String(fieldValue ?? "")}
      onChange={(e) =>
        change(
          typeof fieldValue === "number"
            ? Number(e.target.value)
            : e.target.value,
        )
      }
    >
      {options.map((option) => (
        <option key={option} value={option}>
          {typeof option === "number" ||
          (path[0] === "typography" && ["en", "ar", "tr"].includes(path[1]))
            ? option
            : studioLabel(locale, String(option))}
        </option>
      ))}
    </select>
  ) : typeof fieldValue === "number" && range ? (
    <div className="admin-range">
      <input
        type="range"
        id={controlId}
        min={range.min}
        max={range.max}
        step={range.step}
        value={fieldValue}
        onChange={(e) => change(Number(e.target.value))}
      />
      <output>{fieldValue}</output>
    </div>
  ) : typeof fieldValue === "number" ? (
    <input
      id={controlId}
      type="number"
      step="any"
      value={fieldValue}
      onChange={(e) => change(Number(e.target.value))}
    />
  ) : typeof fieldValue === "string" && /^#[0-9a-f]{6}$/i.test(fieldValue) ? (
    <div className="admin-inline">
      <input
        id={controlId}
        aria-label={label}
        type="color"
        value={fieldValue}
        onChange={(e) => change(e.target.value)}
      />
      <code>{fieldValue}</code>
    </div>
  ) : (
    <input
      id={controlId}
      value={String(fieldValue ?? "")}
      dir={
        /(path|url|domain)/i.test(name)
          ? "ltr"
          : seoLanguage === "ar"
            ? "rtl"
            : seoLanguage
              ? "ltr"
              : undefined
      }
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
    <div data-seo-language={seoLanguage} lang={seoLanguage}>
      <label htmlFor={controlId}>{label}</label>
      {input}
      {resetControl}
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
      <label htmlFor="studio-settings-section">
        {phrase(locale, "Settings section", "قسم الإعدادات", "Ayar bölümü")}
      </label>
      <select
        id="studio-settings-section"
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
      >
        {keys.map((key) => (
          <option value={key} key={key}>
            {studioLabel(locale, key)}
          </option>
        ))}
      </select>
      {selected && (
        <StudioField
          name={selected}
          value={config[selected]}
          original={initial[selected]}
          resetText={phrase(
            locale,
            "Reset this section",
            "إعادة هذا القسم",
            "Bu bölümü sıfırla",
          )}
          path={[]}
          locale={locale}
          media={media}
          change={(next) => change({ ...config, [selected]: next })}
        />
      )}
    </>
  );
}

import type { Locale } from "../locales";

export type TypefaceId =
  | "manrope"
  | "jakarta"
  | "inter"
  | "grotesk"
  | "ibm-plex"
  | "cairo"
  | "tajawal"
  | "noto"
  | "alexandria";

export type Typeface = {
  id: TypefaceId;
  name: string;
  script: "latin" | "arabic";
  family: string;
  weights: "variable" | "static";
  current: boolean;
  note: Record<Locale, string>;
};

export const typefaces: readonly Typeface[] = [
  {
    id: "manrope",
    name: "Manrope",
    script: "latin",
    family: '"Manrope Variable", "Segoe UI", sans-serif',
    weights: "variable",
    current: true,
    note: {
      en: "The current Latin face. Geometric with open counters and a calm, technical tone.",
      ar: "الخط اللاتيني الحالي. هندسي بفراغات مفتوحة ونبرة تقنية هادئة.",
      tr: "Mevcut Latin yüzü. Açık sayaçları olan geometrik ve sakin, teknik bir ton.",
    },
  },
  {
    id: "jakarta",
    name: "Plus Jakarta Sans",
    script: "latin",
    family: '"Plus Jakarta Sans Variable", "Segoe UI", sans-serif',
    weights: "variable",
    current: false,
    note: {
      en: "Friendly geometric forms with a slightly wider stance and stronger display presence.",
      ar: "أشكال هندسية ودودة بوقفة أوسع قليلاً وحضور أقوى في العناوين.",
      tr: "Biraz daha geniş duruşlu ve başlıklarda daha güçlü varlığı olan dostane geometrik formlar.",
    },
  },
  {
    id: "inter",
    name: "Inter",
    script: "latin",
    family: '"Inter Variable", "Segoe UI", sans-serif',
    weights: "variable",
    current: false,
    note: {
      en: "Neutral interface geometry with excellent small-size clarity and a familiar product feel.",
      ar: "هندسة واجهات محايدة بوضوح ممتاز في الأحجام الصغيرة وإحساس منتج مألوف.",
      tr: "Küçük boyutlarda mükemmel netlik ve tanıdık bir ürün hissi sunan nötr arayüz geometrisi.",
    },
  },
  {
    id: "grotesk",
    name: "Space Grotesk",
    script: "latin",
    family: '"Space Grotesk Variable", "Segoe UI", sans-serif',
    weights: "variable",
    current: false,
    note: {
      en: "A technical grotesque with distinctive details. Strong for a cinematic identity, less neutral for body copy.",
      ar: "خط تقني مميز التفاصيل. قوي للهوية السينمائية وأقل حيادية لنص المتن.",
      tr: "Ayırt edici ayrıntılara sahip teknik bir grotesk. Sinematik kimlik için güçlü, gövde metni için daha az nötr.",
    },
  },
  {
    id: "ibm-plex",
    name: "IBM Plex Sans Arabic",
    script: "arabic",
    family: '"IBM Plex Sans Arabic", "Manrope Variable", Tahoma, sans-serif',
    weights: "static",
    current: true,
    note: {
      en: "The current Arabic face. Corporate, even rhythm and a restrained, engineered personality.",
      ar: "الخط العربي الحالي. إيقاع متساوٍ وشخصية هندسية متحفظة.",
      tr: "Mevcut Arapça yüzü. Kurumsal, dengeli ritim ve ölçülü, mühendislik odaklı bir kişilik.",
    },
  },
  {
    id: "cairo",
    name: "Cairo",
    script: "arabic",
    family: '"Cairo Variable", "Manrope Variable", Tahoma, sans-serif',
    weights: "variable",
    current: false,
    note: {
      en: "Geometric and contemporary. Wide counters give headings confidence; body text stays legible.",
      ar: "هندسي ومعاصر. الفراغات الواسعة تمنح العناوين ثقة، ويبقى نص المتن مقروءاً.",
      tr: "Geometrik ve çağdaş. Geniş sayaçlar başlıklara güven verir; gövde metni okunaklı kalır.",
    },
  },
  {
    id: "tajawal",
    name: "Tajawal",
    script: "arabic",
    family: '"Tajawal", "Manrope Variable", Tahoma, sans-serif',
    weights: "static",
    current: false,
    note: {
      en: "Low-contrast humanist shapes with a softer, more editorial texture and compact vertical rhythm.",
      ar: "أشكال إنسانية منخفضة التباين بملمس تحريري أكثر نعومة وإيقاع رأسي مدمج.",
      tr: "Daha yumuşak, daha editoryal bir doku ve kompakt dikey ritimle düşük kontrastlı hümanist formlar.",
    },
  },
  {
    id: "noto",
    name: "Noto Sans Arabic",
    script: "arabic",
    family:
      '"Noto Sans Arabic Variable", "Manrope Variable", Tahoma, sans-serif',
    weights: "variable",
    current: false,
    note: {
      en: "Broad language coverage and a dependable, neutral voice. A safe choice for mixed technical content.",
      ar: "تغطية لغوية واسعة ونبرة محايدة موثوقة. خيار آمن للمحتوى التقني المختلط.",
      tr: "Geniş dil kapsamı ve güvenilir, nötr bir ses. Karma teknik içerik için güvenli bir seçim.",
    },
  },
  {
    id: "alexandria",
    name: "Alexandria",
    script: "arabic",
    family: '"Alexandria Variable", "Manrope Variable", Tahoma, sans-serif',
    weights: "variable",
    current: false,
    note: {
      en: "A contemporary geometric Arabic with tall ascenders and a polished, product-oriented presence.",
      ar: "عربية هندسية معاصرة بامتدادات علوية مرتفعة وحضور مصقول موجّه للمنتجات.",
      tr: "Yüksek üst uzantılar ve cilalı, ürün odaklı bir varlıkla çağdaş geometrik Arapça.",
    },
  },
];

export function typefacesFor(locale: Locale): readonly Typeface[] {
  return typefaces.filter(
    ({ script }) => script === (locale === "ar" ? "arabic" : "latin"),
  );
}

export function resolveTypeface(
  locale: Locale,
  value: string | undefined,
): Typeface {
  const available = typefacesFor(locale);
  return available.find(({ id }) => id === value) ?? available[0];
}

export function typefaceById(id: TypefaceId): Typeface {
  const found = typefaces.find((entry) => entry.id === id);
  if (!found) throw new Error(`Unknown typeface: ${id}`);
  return found;
}

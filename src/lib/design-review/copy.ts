import type { Locale } from "../locales";

const en = {
  title: "Phase 03.1 · Design review",
  badge: "Development only",
  intro:
    "Three complete homepage directions, reviewed with identical content, typography controls and both themes. Public pages stay unchanged until the owner selects a direction.",
  notice:
    "Synthetic preview records are used only in this review route. They are not published content.",
  conceptLabel: "Concept",
  typographyLabel: "Typography",
  languageLabel: "Language",
  themeLabel: "Theme",
  typefaceLabel: "Typeface",
  publicSite: "Open public site",
  backToConcepts: "Back to concepts",
  synthetic: "Synthetic preview",
  sampleRecord: "Sample record",
  viewConcepts: "Concepts",
  viewTypography: "Typography",
  concepts: {
    a: {
      name: "Premium editorial engineering",
      short: "A",
      tagline: "Space, rhythm and a confident editorial voice.",
      description:
        "A calm paper-like composition with a controlled display scale, asymmetric hero, numbered sections and restrained accents.",
    },
    b: {
      name: "Cinematic technical identity",
      short: "B",
      tagline: "A darker stage for an engineering narrative.",
      description:
        "A cinematic hero with blueprint geometry, technical metadata and high-contrast panels. Cyan leads; gold stays rare.",
    },
    c: {
      name: "Modern professional minimalism",
      short: "C",
      tagline: "Clarity without the spectacle.",
      description:
        "A compact, airy layout with a moderate type scale, simple rules and one professional accent. Built for fast reading.",
    },
  },
  facts: {
    basedIn: "Based in",
    focus: "Focus",
    status: "Status",
    education: "Education",
  },
  specimen: {
    title: "Typography comparison",
    lead: "The same identity and paragraph are rendered in every candidate. Compare rhythm, counters, Arabic joining behaviour and Turkish diacritics before choosing.",
    latin: "Latin · English and Turkish",
    arabic: "Arabic · RTL",
    current: "Current",
    candidate: "Candidate",
    headingSample: "Bashar Alzuraiqi",
    roleSample: "Computer Engineering Student · Atatürk University",
    paragraphSample:
      "I study computer engineering and explore how software can solve practical problems through careful, evidence-based work.",
    arabicHeading: "بشار الزريقي",
    arabicRole: "طالب هندسة الحاسوب · جامعة أتاتورك",
    arabicParagraph:
      "أدرس هندسة الحاسوب وأستكشف كيف يمكن للبرمجيات أن تحلّ مشكلات عملية عبر عمل تقني متأنٍ قائم على الدليل.",
    turkishSample: "Bilgisayar Mühendisliği Öğrencisi · Atatürk Üniversitesi",
    notesTitle: "What to compare",
    notes: [
      "Display rhythm from 320 to 1920 px without splitting the name awkwardly.",
      "Arabic joining, vowel marks and line height at body and display sizes.",
      "Turkish İ, ı, ğ, ş and ç at small sizes and in uppercase labels.",
      "Weight range, file size and whether the family covers Latin and Arabic together.",
    ],
    license: "SIL Open Font License 1.1",
    source: "Locally served with Fontsource",
    coverage: "Latin Extended · Turkish",
    arabicCoverage: "Arabic · Latin",
    weights: "Variable weights",
    staticWeights: "Static weights",
    weightsLabel: "Weights",
    licenseLabel: "License",
    coverageLabel: "Coverage",
  },
};

export type ReviewCopy = typeof en;

const ar: ReviewCopy = {
  title: "المرحلة 03.1 · مراجعة التصميم",
  badge: "للتطوير فقط",
  intro:
    "ثلاثة اتجاهات كاملة للصفحة الرئيسية، تُراجع بمحتوى موحّد وأدوات للخطوط والمظهرين. تبقى الصفحات العامة دون تغيير حتى يختار المالك الاتجاه.",
  notice: "تُستخدم سجلات معاينة تجريبية في مسار المراجعة فقط، ولا تُنشر.",
  conceptLabel: "المفهوم",
  typographyLabel: "الخطوط",
  languageLabel: "اللغة",
  themeLabel: "المظهر",
  typefaceLabel: "الخط",
  publicSite: "فتح الموقع العام",
  backToConcepts: "العودة إلى المفاهيم",
  synthetic: "معاينة تجريبية",
  sampleRecord: "سجل تجريبي",
  viewConcepts: "المفاهيم",
  viewTypography: "الخطوط",
  concepts: {
    a: {
      name: "هندسة تحريرية راقية",
      short: "أ",
      tagline: "مساحة وإيقاع وصوت تحريري واثق.",
      description:
        "تكوين هادئ يشبه الورق، بمقياس عرض مضبوط وبطل غير متماثل وأقسام مرقّمة ولمسات محدودة.",
    },
    b: {
      name: "هوية تقنية سينمائية",
      short: "ب",
      tagline: "مسرح داكن لسرد هندسي.",
      description:
        "بطل سينمائي بهندسة مخططات وبيانات تقنية ولوحات عالية التباين. يقود السيان ويبقى الذهب نادراً.",
    },
    c: {
      name: "بساطة مهنية حديثة",
      short: "ج",
      tagline: "وضوح بلا استعراض.",
      description:
        "تخطيط مدمج ومتنفس بمقياس خط معتدل وقواعد بسيطة ولون مهني واحد. مصمم للقراءة السريعة.",
    },
  },
  facts: {
    basedIn: "المقر",
    focus: "التركيز",
    status: "الحالة",
    education: "التعليم",
  },
  specimen: {
    title: "مقارنة الخطوط",
    lead: "يُعرض المحتوى نفسه بكل خط مرشح. قارن الإيقاع والفراغات الداخلية وسلوك الوصل العربي والعلامات التركية قبل الاختيار.",
    latin: "اللاتينية · الإنجليزية والتركية",
    arabic: "العربية · من اليمين إلى اليسار",
    current: "الحالي",
    candidate: "مرشح",
    headingSample: "Bashar Alzuraiqi",
    roleSample: "Computer Engineering Student · Atatürk University",
    paragraphSample:
      "I study computer engineering and explore how software can solve practical problems through careful, evidence-based work.",
    arabicHeading: "بشار الزريقي",
    arabicRole: "طالب هندسة الحاسوب · جامعة أتاتورك",
    arabicParagraph:
      "أدرس هندسة الحاسوب وأستكشف كيف يمكن للبرمجيات أن تحلّ مشكلات عملية عبر عمل تقني متأنٍ قائم على الدليل.",
    turkishSample: "Bilgisayar Mühendisliği Öğrencisi · Atatürk Üniversitesi",
    notesTitle: "ما الذي نقارنه",
    notes: [
      "إيقاع العرض من 320 إلى 1920 بكسل دون تقسيم الاسم بشكل غير طبيعي.",
      "الوصل العربي والعلامات وارتفاع السطر في أحجام النص والعرض.",
      "الحروف التركية İ و ı و ğ و ş و ç في الأحجام الصغيرة والتسميات الكبيرة.",
      "مدى الأوزان وحجم الملف وتغطية العائلة للاتينية والعربية معاً.",
    ],
    license: "رخصة الخطوط المفتوحة SIL 1.1",
    source: "يُقدَّم محلياً عبر Fontsource",
    coverage: "لاتينية موسّعة · تركية",
    arabicCoverage: "عربية · لاتينية",
    weights: "أوزان متغيّرة",
    staticWeights: "أوزان ثابتة",
    weightsLabel: "الأوزان",
    licenseLabel: "الرخصة",
    coverageLabel: "التغطية",
  },
};

const tr: ReviewCopy = {
  title: "Faz 03.1 · Tasarım incelemesi",
  badge: "Yalnızca geliştirme",
  intro:
    "Aynı içerik, tipografi kontrolleri ve iki tema ile incelenen üç eksiksiz ana sayfa yönü. Sahip bir yön seçene kadar kamuya açık sayfalar değişmez.",
  notice:
    "Sentetik önizleme kayıtları yalnızca bu inceleme rotasında kullanılır. Yayımlanmış içerik değildir.",
  conceptLabel: "Konsept",
  typographyLabel: "Tipografi",
  languageLabel: "Dil",
  themeLabel: "Tema",
  typefaceLabel: "Yazı tipi",
  publicSite: "Kamuya açık siteyi aç",
  backToConcepts: "Konseptlere dön",
  synthetic: "Sentetik önizleme",
  sampleRecord: "Örnek kayıt",
  viewConcepts: "Konseptler",
  viewTypography: "Tipografi",
  concepts: {
    a: {
      name: "Üst düzey editoryal mühendislik",
      short: "A",
      tagline: "Boşluk, ritim ve kendinden emin bir editoryal ses.",
      description:
        "Kontrollü bir görsel ölçek, asimetrik kahraman, numaralı bölümler ve ölçülü vurgularla sakin, kâğıt benzeri bir kompozisyon.",
    },
    b: {
      name: "Sinematik teknik kimlik",
      short: "B",
      tagline: "Mühendislik anlatısı için daha karanlık bir sahne.",
      description:
        "Plan geometrisi, teknik üst veriler ve yüksek kontrastlı panellerle sinematik bir kahraman. Camgöbeği öncülük eder; altın nadir kalır.",
    },
    c: {
      name: "Modern profesyonel minimalizm",
      short: "C",
      tagline: "Gösterişsiz netlik.",
      description:
        "Ölçülü bir tip ölçeği, basit çizgiler ve tek bir profesyonel vurguyla kompakt, ferah bir düzen. Hızlı okuma için tasarlandı.",
    },
  },
  facts: {
    basedIn: "Konum",
    focus: "Odak",
    status: "Durum",
    education: "Eğitim",
  },
  specimen: {
    title: "Tipografi karşılaştırması",
    lead: "Aynı kimlik ve paragraf her adayla oluşturulur. Seçimden önce ritmi, sayaçları, Arapça birleşme davranışını ve Türkçe işaretleri karşılaştırın.",
    latin: "Latin · İngilizce ve Türkçe",
    arabic: "Arapça · Sağdan sola",
    current: "Mevcut",
    candidate: "Aday",
    headingSample: "Bashar Alzuraiqi",
    roleSample: "Computer Engineering Student · Atatürk University",
    paragraphSample:
      "I study computer engineering and explore how software can solve practical problems through careful, evidence-based work.",
    arabicHeading: "بشار الزريقي",
    arabicRole: "طالب هندسة الحاسوب · جامعة أتاتورك",
    arabicParagraph:
      "أدرس هندسة الحاسوب وأستكشف كيف يمكن للبرمجيات أن تحلّ مشكلات عملية عبر عمل تقني متأنٍ قائم على الدليل.",
    turkishSample: "Bilgisayar Mühendisliği Öğrencisi · Atatürk Üniversitesi",
    notesTitle: "Neye bakmalı",
    notes: [
      "Adı garip biçimde bölmeden 320–1920 px arasında görsel ritim.",
      "Gövde ve başlık boyutlarında Arapça birleşme, hareke ve satır yüksekliği.",
      "Küçük boyutlarda ve büyük harfli etiketlerde Türkçe İ, ı, ğ, ş ve ç.",
      "Ağırlık aralığı, dosya boyutu ve ailenin Latin ile Arapçayı birlikte kapsaması.",
    ],
    license: "SIL Open Font License 1.1",
    source: "Fontsource ile yerel olarak sunulur",
    coverage: "Genişletilmiş Latin · Türkçe",
    arabicCoverage: "Arapça · Latin",
    weights: "Değişken ağırlıklar",
    staticWeights: "Sabit ağırlıklar",
    weightsLabel: "Ağırlıklar",
    licenseLabel: "Lisans",
    coverageLabel: "Kapsam",
  },
};

export const reviewCopy = { en, ar, tr } satisfies Record<Locale, ReviewCopy>;

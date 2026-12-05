import type { Locale } from "../locales";

export type LocalizedText = Record<Locale, string>;

export type SampleProject = {
  id: string;
  title: LocalizedText;
  summary: LocalizedText;
  technologies: readonly string[];
  status: "completed" | "in-progress" | "maintained";
  year: string;
};

export type SampleExpertise = {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  skills: readonly string[];
};

export type SampleResearch = {
  id: string;
  title: LocalizedText;
  summary: LocalizedText;
  phase: "interest" | "proposal" | "experiment";
};

export type SampleJourney = {
  id: string;
  period: string;
  title: LocalizedText;
  organization: LocalizedText;
  summary: LocalizedText;
};

export type SampleCredential = {
  id: string;
  title: LocalizedText;
  issuer: LocalizedText;
  year: string;
};

/**
 * Development-only records for the Phase 03.1 review route. Every record is
 * synthetic and must never be rendered on a public page.
 */
export const sampleProjects: readonly SampleProject[] = [
  {
    id: "sample-signal",
    title: {
      en: "Signal analysis toolkit",
      ar: "مجموعة أدوات تحليل الإشارات",
      tr: "Sinyal analizi araç seti",
    },
    summary: {
      en: "A sample case study used to test dense technical summaries, status labels and a compact technology list.",
      ar: "دراسة حالة تجريبية لاختبار الملخصات التقنية الكثيفة وعلامات الحالة وقائمة تقنيات مدمجة.",
      tr: "Yoğun teknik özetleri, durum etiketlerini ve kompakt teknoloji listesini test etmek için örnek bir vaka çalışması.",
    },
    technologies: ["Python", "NumPy", "Matplotlib"],
    status: "completed",
    year: "2025",
  },
  {
    id: "sample-campus",
    title: {
      en: "Campus navigation study",
      ar: "دراسة تنقل الحرم الجامعي",
      tr: "Kampüs navigasyon çalışması",
    },
    summary: {
      en: "A sample applied-research layout for scope notes, diagrams and a clear boundary between evidence and proposal.",
      ar: "تخطيط بحث تطبيقي تجريبي لملاحظات النطاق والمخططات والحد الفاصل بين الدليل والمقترح.",
      tr: "Kapsam notları, diyagramlar ve kanıt ile öneri arasındaki net sınır için örnek bir uygulamalı araştırma düzeni.",
    },
    technologies: ["TypeScript", "React", "GIS"],
    status: "in-progress",
    year: "2025",
  },
  {
    id: "sample-notes",
    title: {
      en: "Structured notes engine",
      ar: "محرك الملاحظات المنظمة",
      tr: "Yapılandırılmış not motoru",
    },
    summary: {
      en: "A sample systems project used to check long titles, technology lists and maintained status at every width.",
      ar: "مشروع أنظمة تجريبي لاختبار العناوين الطويلة وقوائم التقنيات وحالة الصيانة عند كل عرض.",
      tr: "Uzun başlıkları, teknoloji listelerini ve sürdürülüyor durumunu her genişlikte test etmek için örnek bir sistem projesi.",
    },
    technologies: ["Go", "PostgreSQL", "Docker"],
    status: "maintained",
    year: "2024",
  },
];

export const sampleExpertise: readonly SampleExpertise[] = [
  {
    id: "systems",
    title: {
      en: "Software systems",
      ar: "أنظمة البرمجيات",
      tr: "Yazılım sistemleri",
    },
    description: {
      en: "Interfaces, services and the data layer behind them.",
      ar: "الواجهات والخدمات وطبقة البيانات خلفها.",
      tr: "Arayüzler, servisler ve arkalarındaki veri katmanı.",
    },
    skills: ["TypeScript", "React", "Node.js", "PostgreSQL"],
  },
  {
    id: "applied-ai",
    title: {
      en: "Applied AI",
      ar: "الذكاء الاصطناعي التطبيقي",
      tr: "Uygulamalı yapay zekâ",
    },
    description: {
      en: "Computer vision experiments with reproducible evaluation.",
      ar: "تجارب في الرؤية الحاسوبية مع تقييم قابل للتكرار.",
      tr: "Yeniden üretilebilir değerlendirmeyle bilgisayarlı görü deneyleri.",
    },
    skills: ["Python", "PyTorch", "OpenCV", "NumPy"],
  },
  {
    id: "foundations",
    title: {
      en: "Engineering foundations",
      ar: "الأساسات الهندسية",
      tr: "Mühendislik temelleri",
    },
    description: {
      en: "The theory that keeps practical decisions honest.",
      ar: "النظرية التي تُبقي القرارات العملية صادقة.",
      tr: "Pratik kararları dürüst tutan teori.",
    },
    skills: ["Algorithms", "Data structures", "Networks", "Operating systems"],
  },
  {
    id: "practice",
    title: {
      en: "Engineering practice",
      ar: "الممارسة الهندسية",
      tr: "Mühendislik pratiği",
    },
    description: {
      en: "Tools for readable, testable and repeatable work.",
      ar: "أدوات لعمل مقروء وقابل للاختبار والتكرار.",
      tr: "Okunabilir, test edilebilir ve tekrarlanabilir iş için araçlar.",
    },
    skills: ["Git", "Linux", "Docker", "Testing"],
  },
];

export const sampleEducation = {
  programme: {
    en: "B.Sc. Computer Engineering",
    ar: "بكالوريوس هندسة الحاسوب",
    tr: "Bilgisayar Mühendisliği Lisans",
  } satisfies LocalizedText,
  institution: {
    en: "Atatürk University",
    ar: "جامعة أتاتورك",
    tr: "Atatürk Üniversitesi",
  } satisfies LocalizedText,
  period: {
    en: "2022 — Present",
    ar: "2022 — حتى الآن",
    tr: "2022 — Günümüz",
  } satisfies LocalizedText,
};

export const sampleResearch: readonly SampleResearch[] = [
  {
    id: "sample-edge",
    title: {
      en: "Efficient inference at the edge",
      ar: "استدلال فعّال على الأطراف",
      tr: "Uçta verimli çıkarım",
    },
    summary: {
      en: "A sample experiment record for measuring latency and memory without overstating results.",
      ar: "سجل تجربة تجريبي لقياس زمن الاستجابة والذاكرة دون مبالغة في النتائج.",
      tr: "Sonuçları abartmadan gecikme ve belleği ölçmek için örnek bir deney kaydı.",
    },
    phase: "experiment",
  },
  {
    id: "sample-access",
    title: {
      en: "Accessible campus wayfinding",
      ar: "إرشاد ميسّر داخل الحرم الجامعي",
      tr: "Erişilebilir kampüs yön bulma",
    },
    summary: {
      en: "A sample proposal for testing sign placement and multilingual route labels.",
      ar: "مقترح تجريبي لاختبار مواضع اللافتات وتسميات المسارات متعددة اللغات.",
      tr: "Tabela yerleşimini ve çok dilli rota etiketlerini test etmek için örnek bir öneri.",
    },
    phase: "proposal",
  },
  {
    id: "sample-notes-research",
    title: {
      en: "Structured notes for engineering study",
      ar: "ملاحظات منظمة لدراسة الهندسة",
      tr: "Mühendislik eğitimi için yapılandırılmış notlar",
    },
    summary: {
      en: "A sample interest record that stays clearly below the threshold of a formal publication.",
      ar: "سجل اهتمام تجريبي يبقى بوضوح دون عتبة المنشور الرسمي.",
      tr: "Resmi yayın eşiğinin açıkça altında kalan örnek bir ilgi kaydı.",
    },
    phase: "interest",
  },
];

export const sampleJourney: readonly SampleJourney[] = [
  {
    id: "sample-journey-2025",
    period: "2025",
    title: {
      en: "Applied research milestone",
      ar: "محطة بحث تطبيقي",
      tr: "Uygulamalı araştırma dönüm noktası",
    },
    organization: {
      en: "Sample record",
      ar: "سجل تجريبي",
      tr: "Örnek kayıt",
    },
    summary: {
      en: "A synthetic milestone used to test how a dated entry reads in the timeline.",
      ar: "محطة تجريبية لاختبار قراءة مدخل مؤرخ داخل الخط الزمني.",
      tr: "Tarihli bir girişin zaman çizelgesinde nasıl okunduğunu test eden sentetik bir dönüm noktası.",
    },
  },
  {
    id: "sample-journey-2024",
    period: "2024",
    title: {
      en: "Technical practice milestone",
      ar: "محطة ممارسة تقنية",
      tr: "Teknik pratik dönüm noktası",
    },
    organization: {
      en: "Sample record",
      ar: "سجل تجريبي",
      tr: "Örnek kayıt",
    },
    summary: {
      en: "A synthetic entry for checking rhythm across three timeline columns.",
      ar: "مدخل تجريبي لفحص الإيقاع عبر ثلاثة أعمدة زمنية.",
      tr: "Üç zaman çizelgesi sütununda ritmi kontrol etmek için sentetik bir giriş.",
    },
  },
  {
    id: "sample-journey-2023",
    period: "2023",
    title: {
      en: "Community milestone",
      ar: "محطة مجتمعية",
      tr: "Topluluk dönüm noktası",
    },
    organization: {
      en: "Sample record",
      ar: "سجل تجريبي",
      tr: "Örnek kayıt",
    },
    summary: {
      en: "A synthetic entry that keeps the section populated during visual review.",
      ar: "مدخل تجريبي يُبقي القسم ممتلئاً أثناء المراجعة البصرية.",
      tr: "Görsel inceleme sırasında bölümü dolu tutan sentetik bir giriş.",
    },
  },
];

export const sampleCredentials: readonly SampleCredential[] = [
  {
    id: "sample-credential-1",
    title: {
      en: "Sample technical certificate",
      ar: "شهادة تقنية تجريبية",
      tr: "Örnek teknik sertifika",
    },
    issuer: {
      en: "Sample issuer",
      ar: "جهة مانحة تجريبية",
      tr: "Örnek kurum",
    },
    year: "2025",
  },
  {
    id: "sample-credential-2",
    title: {
      en: "Sample academic honor",
      ar: "تكريم أكاديمي تجريبي",
      tr: "Örnek akademik ödül",
    },
    issuer: {
      en: "Sample institution",
      ar: "مؤسسة تجريبية",
      tr: "Örnek kurum",
    },
    year: "2024",
  },
  {
    id: "sample-credential-3",
    title: {
      en: "Sample professional training",
      ar: "تدريب مهني تجريبي",
      tr: "Örnek profesyonel eğitim",
    },
    issuer: {
      en: "Sample provider",
      ar: "مزود تجريبي",
      tr: "Örnek sağlayıcı",
    },
    year: "2024",
  },
];

export const sampleFacts = {
  location: {
    en: "Türkiye",
    ar: "تركيا",
    tr: "Türkiye",
  } satisfies LocalizedText,
  focus: {
    en: "Software systems",
    ar: "أنظمة البرمجيات",
    tr: "Yazılım sistemleri",
  } satisfies LocalizedText,
  status: {
    en: "Undergraduate student",
    ar: "طالب مرحلة جامعية",
    tr: "Lisans öğrencisi",
  } satisfies LocalizedText,
};

import type { Locale } from "./locales";
import type { navigation } from "./site";
import type { Theme } from "./theme";

export type Messages = {
  name: string;
  title: string;
  university: string;
  summary: string;
  work: string;
  contact: string;
  aboutText: string;
  skip: string;
  navigation: string;
  breadcrumbs: string;
  languages: string;
  themeLabel: string;
  positioning: string;
  menu: string;
  themes: Record<Theme, string>;
  groups: Record<(typeof navigation)[number]["key"], string>;
};

export const messages = {
  en: {
    name: "Bashar Alzuraiqi",
    title: "Computer Engineering Student",
    university: "Atatürk University · Türkiye",
    summary:
      "I study computer engineering and explore how software can solve practical problems.",
    work: "Explore My Work",
    contact: "Contact Me",
    aboutText:
      "I’m interested in engineering, research, and building useful software.",
    skip: "Skip to content",
    navigation: "Primary navigation",
    breadcrumbs: "Breadcrumbs",
    languages: "Languages",
    themeLabel: "Appearance",
    positioning: "Engineering · Research · Leadership · Innovation",
    menu: "Menu",
    themes: { dark: "Dark", light: "Light", system: "System" },
    groups: {
      home: "Home",
      about: "About",
      projects: "Projects",
      research: "Research",
      credentials: "Credentials",
      journey: "Journey",
      contact: "Contact",
    },
  },
  ar: {
    name: "بشار الزريقي",
    title: "طالب هندسة حاسوب",
    university: "جامعة أتاتورك · تركيا",
    summary:
      "أدرس هندسة الحاسوب وأستكشف كيف يمكن للبرمجيات أن تحلّ مشكلات عملية.",
    work: "استكشف أعمالي",
    contact: "تواصل معي",
    aboutText: "أهتم بالهندسة والبحث وتطوير برمجيات مفيدة.",
    skip: "انتقل إلى المحتوى",
    navigation: "التنقل الرئيسي",
    breadcrumbs: "مسار التنقل",
    languages: "اللغات",
    themeLabel: "المظهر",
    positioning: "الهندسة · البحث · القيادة · الابتكار",
    menu: "القائمة",
    themes: { dark: "داكن", light: "فاتح", system: "النظام" },
    groups: {
      home: "الرئيسية",
      about: "نبذة",
      projects: "المشاريع",
      research: "البحث",
      credentials: "الشهادات",
      journey: "المسيرة",
      contact: "التواصل",
    },
  },
  tr: {
    name: "Bashar Alzuraiqi",
    title: "Bilgisayar Mühendisliği Öğrencisi",
    university: "Atatürk Üniversitesi · Türkiye",
    summary:
      "Bilgisayar mühendisliği okuyorum ve yazılımın günlük sorunlara nasıl çözüm sunabileceğini araştırıyorum.",
    work: "Çalışmalarımı İncele",
    contact: "İletişime Geç",
    aboutText:
      "Mühendislik, araştırma ve faydalı yazılımlar geliştirmekle ilgileniyorum.",
    skip: "İçeriğe geç",
    navigation: "Ana gezinme",
    breadcrumbs: "İçerik yolu",
    languages: "Diller",
    themeLabel: "Görünüm",
    positioning: "Mühendislik · Araştırma · Liderlik · Yenilik",
    menu: "Menü",
    themes: { dark: "Koyu", light: "Açık", system: "Sistem" },
    groups: {
      home: "Ana Sayfa",
      about: "Hakkımda",
      projects: "Projeler",
      research: "Araştırma",
      credentials: "Belgeler",
      journey: "Yolculuk",
      contact: "İletişim",
    },
  },
} satisfies Record<Locale, Messages>;

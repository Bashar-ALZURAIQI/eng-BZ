import type { Locale } from "./locales";
import type { MotionPreference } from "./motion";

export const motionCopy = {
  en: {
    label: "Motion settings",
    preference: "Animation preference",
    options: { system: "System", reduced: "Reduced", full: "Full", off: "Off" },
    skip: "Skip intro",
  },
  ar: {
    label: "إعدادات الحركة",
    preference: "تفضيل الحركة",
    options: {
      system: "النظام",
      reduced: "محدودة",
      full: "كاملة",
      off: "إيقاف",
    },
    skip: "تخطَّ المقدمة",
  },
  tr: {
    label: "Hareket ayarları",
    preference: "Animasyon tercihi",
    options: {
      system: "Sistem",
      reduced: "Azaltılmış",
      full: "Tam",
      off: "Kapalı",
    },
    skip: "Girişi atla",
  },
} satisfies Record<
  Locale,
  {
    label: string;
    preference: string;
    options: Record<MotionPreference, string>;
    skip: string;
  }
>;

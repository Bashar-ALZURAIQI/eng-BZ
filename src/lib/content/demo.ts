import { locales, type Locale } from "../locales.ts";
import type { LanguageVersion } from "./manual.ts";
import { projectView } from "./projection.ts";
import type {
  ProjectEditorial,
  ProjectVersionFields,
  PublicProject,
} from "./types";

const writing = {
  en: {
    title: "Signal sandbox",
    second: "Layout sandbox",
    summary: "Synthetic data for reviewing the public interface.",
    detail:
      "The example follows a small series of fictional measurements from input through validation and normalization. The displayed values demonstrate how an engineering case study can explain assumptions, intermediate steps, and limitations in a continuous reading section.",
    section: "Synthetic sample",
    role: "Interface verification only.",
    alt: "Sample BZ symbol",
    quote: "Each result can be repeated.",
    caption: "Example readings",
    unit: "Unit",
    link: "Return to public homepage",
  },
  ar: {
    title: "مختبر الإشارات",
    second: "مختبر التخطيط",
    summary: "بيانات تجريبية لمراجعة الواجهة العامة.",
    detail:
      "يتتبّع المثال مجموعة صغيرة من القياسات التجريبية، من إدخال البيانات إلى التحقق منها وتطبيعها. توضح القيم كيف يمكن لدراسة حالة هندسية أن تشرح الافتراضات والخطوات الوسيطة وحدود التجربة ضمن نص متصل يسهل قراءته.",
    section: "عيّنة تجريبية",
    role: "مخصّص للتحقق من الواجهة.",
    alt: "نموذج لرمز BZ",
    quote: "يمكن تكرار كل نتيجة.",
    caption: "قراءات تجريبية",
    unit: "الوحدة",
    link: "العودة إلى الصفحة الرئيسية",
  },
  tr: {
    title: "Sinyal deneme alanı",
    second: "Düzen deneme alanı",
    summary: "Genel arayüzü incelemek için sentetik veri.",
    detail:
      "Bu örnek, kurgusal bir ölçüm dizisini veri girişinden doğrulama ve normalleştirmeye kadar izler. Gösterilen değerler, bir mühendislik vaka çalışmasının varsayımları, ara adımları ve sınırlamaları kesintisiz bir okuma bölümünde nasıl açıklayabileceğini gösterir.",
    section: "Sentetik örnek",
    role: "Arayüz doğrulaması için.",
    alt: "Örnek BZ simgesi",
    quote: "Her sonuç tekrarlanabilir.",
    caption: "Örnek ölçümler",
    unit: "Birim",
    link: "Ana sayfaya dön",
  },
} satisfies Record<Locale, Record<string, string>>;

function language(
  locale: Locale,
  second: boolean,
): LanguageVersion<ProjectVersionFields> {
  const copy = writing[locale];
  return {
    origin: "owner-manual",
    revision: 1,
    review: { decision: "approved", revision: 1 },
    fields: {
      title: second ? copy.second : copy.title,
      summary: copy.summary,
      role: copy.role,
      highlights: [copy.section],
      caseStudy: [
        { type: "heading", level: 3, text: copy.section },
        { type: "paragraph", content: [copy.summary] },
        { type: "paragraph", content: [copy.detail] },
        { type: "list", ordered: false, items: [[copy.role], [copy.summary]] },
        {
          type: "list",
          ordered: true,
          items: [[copy.section], [copy.caption]],
        },
        { type: "quote", content: [copy.quote] },
        {
          type: "image",
          assetId: "example-mark",
          alt: copy.alt,
          caption: copy.alt,
        },
        {
          type: "table",
          caption: copy.caption,
          headers: [copy.unit],
          rows: [["ms"]],
        },
        {
          type: "code",
          code: "const sample = [12, 18, 24];\nconst measurementsInMilliseconds = sample.map((reading) => ({ value: reading, unit: 'ms' }));",
          language: "ts",
        },
        {
          type: "paragraph",
          content: [{ text: copy.link, href: `/${locale}` }],
        },
      ],
    },
  };
}

/** Test records simulate review of fictional content. They make no owner claims. */
export function syntheticProject(second = false): ProjectEditorial {
  const slug = second ? "example-layout" : "example-case-study";
  return {
    id: slug,
    status: "published",
    visibility: "public-view-only",
    shared: {
      slug,
      category: second ? "web-platform" : "software-systems",
      maturity: "in-progress",
      verification: "unverified",
      featured: !second,
      order: second ? 2 : 1,
      technologies: second ? ["CSS"] : ["TypeScript"],
      repository: "/en/projects",
      provenance: [],
    },
    translations: {
      en: language("en", second),
      ar: language("ar", second),
      tr: language("tr", second),
    },
  };
}

export function previewProjects(): PublicProject[] {
  if (process.env.NODE_ENV !== "development") return [];
  return [syntheticProject(), syntheticProject(true)].flatMap((record) => {
    const project = projectView(record);
    return project ? [project] : [];
  });
}

export const previewLabels = {
  en: "Development preview · synthetic content",
  ar: "معاينة التطوير · محتوى تجريبي",
  tr: "Geliştirme önizlemesi · sentetik içerik",
} satisfies Record<keyof typeof locales, string>;

export const previewImage = (assetId: string) =>
  process.env.NODE_ENV === "development" && assetId === "example-mark"
    ? { src: "/brand/monogram.svg", width: 48, height: 48 }
    : undefined;

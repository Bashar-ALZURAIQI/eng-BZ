import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HomeRecordPreviews } from "../../../components/home-record-previews";
import { PageEmpty, PageHeader } from "../../../components/page-header";
import {
  CredentialListing,
  JourneyListing,
  ProjectListing,
  ResearchListing,
} from "../../../components/portfolio-records";
import { Container, TextLink } from "../../../components/ui";
import { copy as contentCopy } from "../../../lib/content/copy";
import { isLocale } from "../../../lib/locales";
import { messages } from "../../../lib/messages";
import { localeHref } from "../../../lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

const pages = [
  "home",
  "projects",
  "research",
  "credentials",
  "journey",
] as const;
const counts = [0, 1, 3, 12, 75] as const;
const labels = {
  en: {
    title: "Content density review",
    lead: "Fictional examples for checking how the layouts adapt to different amounts of content.",
    view: "Page",
    count: "Records",
    apply: "Preview layout",
    none: "Empty homepage content",
    sparse:
      "The homepage shows the profile and contact invitation when no project previews are available.",
  },
  ar: {
    title: "مراجعة كثافة المحتوى",
    lead: "أمثلة تجريبية لمراجعة التخطيط عند عرض كميات مختلفة من المحتوى.",
    view: "الصفحة",
    count: "عدد السجلات",
    apply: "معاينة التخطيط",
    none: "الرئيسية عند غياب السجلات",
    sparse: "تعرض الرئيسية النبذة ودعوة التواصل عند غياب معاينات المشاريع.",
  },
  tr: {
    title: "İçerik yoğunluğu incelemesi",
    lead: "Yerleşimin farklı içerik yoğunluklarına nasıl uyum sağladığını gösteren kurgusal örnekler.",
    view: "Sayfa",
    count: "Kayıt sayısı",
    apply: "Yerleşimi önizle",
    none: "Boş ana sayfa içeriği",
    sparse:
      "Proje önizlemesi olmadığında ana sayfa profili ve iletişim davetini gösterir.",
  },
} as const;

export default async function DesignLayout({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const view = pages.find((page) => page === query.page) ?? "home";
  const count = counts.find((amount) => String(amount) === query.count) ?? 3;
  const { designRecords } = await import("./records");
  const records = designRecords(count);
  const copy = labels[locale];
  const names = messages[locale].groups;
  const firstProject = records.projects[0];

  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader title={copy.title} lead={copy.lead} />
      <form className="filter-bar density-controls" method="get">
        <label className="filter-field">
          <span>{copy.view}</span>
          <select name="page" defaultValue={view}>
            {pages.map((page) => (
              <option key={page} value={page}>
                {names[page]}
              </option>
            ))}
          </select>
        </label>
        <label className="filter-field">
          <span>{copy.count}</span>
          <select name="count" defaultValue={count}>
            {counts.map((amount) => (
              <option key={amount} value={amount}>
                {new Intl.NumberFormat(locale).format(amount)}
              </option>
            ))}
          </select>
        </label>
        <button className="filter-clear" type="submit">
          {copy.apply}
        </button>
      </form>
      <div
        className="density-result"
        data-density-preview={view}
        data-record-count={count}
      >
        {view === "home" ? (
          firstProject ? (
            <HomeRecordPreviews
              locale={locale}
              {...records}
              projectCovers={{
                [firstProject.id]: {
                  src: "/brand/monogram.svg",
                  width: 96,
                  height: 96,
                  alt: "",
                },
              }}
            />
          ) : (
            <PageEmpty
              title={copy.none}
              action={
                <TextLink href={localeHref(locale, "")}>
                  {contentCopy[locale].sections.about}
                </TextLink>
              }
            >
              {copy.sparse}
            </PageEmpty>
          )
        ) : null}
        {view === "projects" ? (
          <ProjectListing locale={locale} projects={records.projects} />
        ) : null}
        {view === "research" ? (
          <ResearchListing locale={locale} records={records.research} />
        ) : null}
        {view === "credentials" ? (
          <CredentialListing
            locale={locale}
            credentials={records.credentials}
          />
        ) : null}
        {view === "journey" ? (
          <JourneyListing locale={locale} records={records.journey} />
        ) : null}
      </div>
    </Container>
  );
}

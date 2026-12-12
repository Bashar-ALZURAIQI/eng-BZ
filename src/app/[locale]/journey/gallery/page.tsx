import Image from "next/image";
import { notFound } from "next/navigation";
import { PageHeader } from "../../../../components/page-header";
import { Container } from "../../../../components/ui";
import { pageMetadata } from "../../../../lib/content/metadata";
import { isLocale } from "../../../../lib/locales";
import {
  loadPublishedAttachments,
  publishedDataEnabled,
} from "../../../../lib/supabase/publication";
import { createPublicSupabaseClient } from "../../../../lib/supabase/server";
import {
  loadRelatedRecords,
  RelatedRecords,
} from "../../../../components/public/related-records";

const titles = { en: "Gallery", ar: "المعرض", tr: "Galeri" };
type Route = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string }>;
};
const categories = {
  projects: { en: "Projects", ar: "المشاريع", tr: "Projeler" },
  research: { en: "Research", ar: "البحث العلمي", tr: "Araştırma" },
  events: { en: "Events", ar: "الفعاليات", tr: "Etkinlikler" },
  awards: { en: "Awards", ar: "الجوائز", tr: "Ödüller" },
  community: { en: "Community", ar: "المجتمع", tr: "Toplum" },
} as const;

export async function generateMetadata({ params }: Route) {
  const { locale } = await params;
  return isLocale(locale)
    ? pageMetadata(titles[locale], "", locale, "/journey/gallery")
    : {};
}

export default async function Gallery({ params, searchParams }: Route) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const entries = publishedDataEnabled()
    ? ((
        await createPublicSupabaseClient()
          .from("public_gallery")
          .select("id,title,summary,category")
          .eq("locale", locale)
          .order("sort_order")
          .limit(80)
      ).data ?? [])
    : [];
  const attachments = await loadPublishedAttachments(
    entries.flatMap(({ id }) => (id ? [id] : [])),
  );
  const { category } = await searchParams;
  const available = (
    Object.keys(categories) as (keyof typeof categories)[]
  ).filter((key) => entries.some((entry) => entry.category === key));
  const active = available.find((key) => key === category);
  const images = entries
    .filter((entry) => !active || entry.category === active)
    .flatMap((entry) =>
      attachments.flatMap((asset) =>
        asset.id &&
        asset.mime_type === "image/webp" &&
        entry.title &&
        asset.content_item_id === entry.id
          ? [
              {
                id: asset.id,
                source: entry.id,
                title: entry.title,
                caption: entry.summary,
              },
            ]
          : [],
      ),
    );
  const related = await loadRelatedRecords(
    locale,
    images.map(({ source }) => source),
  );
  const empty = {
    en: "No images have been published here yet.",
    ar: "لا توجد صور منشورة هنا بعد.",
    tr: "Burada henüz görsel yayımlanmadı.",
  };
  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader title={titles[locale]} lead="" />
      {available.length > 0 && (
        <form method="get" className="page-section">
          <label>
            {{ en: "Category", ar: "الفئة", tr: "Kategori" }[locale]}{" "}
            <select name="category" defaultValue={active ?? ""}>
              <option value="">
                {{ en: "All", ar: "الكل", tr: "Tümü" }[locale]}
              </option>
              {available.map((key) => (
                <option key={key} value={key}>
                  {categories[key][locale]}
                </option>
              ))}
            </select>
          </label>{" "}
          <button className="ui-button" type="submit">
            {
              {
                en: "Filter images",
                ar: "تصفية الصور",
                tr: "Görselleri filtrele",
              }[locale]
            }
          </button>
        </form>
      )}
      {images.length ? (
        <div className="record-grid">
          {images.map(({ id, source, title, caption }) => (
            <figure key={id} className="ui-card">
              <a href={`/api/content-media/${id}`}>
                <Image
                  src={`/api/content-media/${id}`}
                  alt={title}
                  width={640}
                  height={480}
                  unoptimized
                  style={{ width: "100%", height: "auto" }}
                />
              </a>
              <figcaption>
                {caption || title}
                <RelatedRecords
                  locale={locale}
                  records={related.filter(
                    (record) => record.source_id === source,
                  )}
                />
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p>{empty[locale]}</p>
      )}
    </Container>
  );
}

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

const titles = { en: "Gallery", ar: "المعرض", tr: "Galeri" };
type Route = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Route) {
  const { locale } = await params;
  return isLocale(locale)
    ? pageMetadata(titles[locale], "", locale, "/journey/gallery")
    : {};
}

export default async function Gallery({ params }: Route) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const entries = publishedDataEnabled()
    ? ((
        await createPublicSupabaseClient()
          .from("public_gallery")
          .select("id,title,summary")
          .eq("locale", locale)
          .order("sort_order")
          .limit(80)
      ).data ?? [])
    : [];
  const attachments = await loadPublishedAttachments(
    entries.flatMap(({ id }) => (id ? [id] : [])),
  );
  const images = attachments.flatMap((asset) => {
    const entry = entries.find(({ id }) => id === asset.content_item_id);
    return asset.id && asset.mime_type === "image/webp" && entry?.title
      ? [{ id: asset.id, title: entry.title, caption: entry.summary }]
      : [];
  });
  const empty = {
    en: "No images have been published here yet.",
    ar: "لا توجد صور منشورة هنا بعد.",
    tr: "Burada henüz görsel yayımlanmadı.",
  };
  return (
    <Container as="main" id="main" tabIndex={-1} className="page">
      <PageHeader title={titles[locale]} lead="" />
      {images.length ? (
        <div className="record-grid">
          {images.map(({ id, title, caption }) => (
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
              <figcaption>{caption || title}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p>{empty[locale]}</p>
      )}
    </Container>
  );
}

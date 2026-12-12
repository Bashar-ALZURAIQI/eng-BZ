import type { Locale } from "../lib/locales";
import type { loadPublishedAttachments } from "../lib/supabase/publication";

export function PublishedAttachments({
  attachments,
  locale,
}: {
  attachments: Awaited<ReturnType<typeof loadPublishedAttachments>>;
  locale: Locale;
}) {
  if (!attachments.length) return null;
  const labels = {
    en: { document: "Download document", image: "View image" },
    ar: { document: "تنزيل المستند", image: "عرض الصورة" },
    tr: { document: "Belgeyi indir", image: "Görseli görüntüle" },
  }[locale];

  return (
    <ul>
      {attachments.map(({ id, mime_type: mime }, index) =>
        id ? (
          <li key={id}>
            <a className="ui-link" href={`/api/content-media/${id}`}>
              {mime === "application/pdf" ? labels.document : labels.image}
              {attachments.length > 1 ? ` ${index + 1}` : ""}
            </a>
          </li>
        ) : null,
      )}
    </ul>
  );
}

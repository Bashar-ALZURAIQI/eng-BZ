import { notFound } from "next/navigation";
import { StudioEditor } from "../../../../../components/admin/studio-editor";
import { saveStudio } from "../../../../../lib/admin/actions";
import { adminRead } from "../../../../../lib/admin/data";
import { referencesSchema } from "../../../../../lib/admin/editorial";
import { modules, phrase, rowLabel } from "../../../../../lib/admin/labels";
import {
  studios,
  studioVersions,
  type Studio,
} from "../../../../../lib/admin/studio";
import { ownerLocale } from "../../../../../lib/owner/pages";

export default async function PrivateStudio({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; studio: string }>;
  searchParams: Promise<{ revision?: string }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const key = (await params).studio as Studio;
  if (!studios.includes(key)) notFound();
  const [versions, references, query] = await Promise.all([
    client.rpc("admin_studio_versions", {
      p_studio: key === "seo" ? "seo" : "appearance",
    }),
    key === "portrait"
      ? client.rpc("admin_portrait_references")
      : client.rpc("admin_references"),
    searchParams,
  ]);
  const data = studioVersions.safeParse(versions.data);
  const assets = referencesSchema.safeParse(references.data);
  const selected = data.success
    ? (data.data.versions.find((row) => row.id === query.revision) ??
      data.data.live)
    : null;
  return (
    <>
      <header className="admin-heading">
        <div>
          <h1>
            {rowLabel(
              locale,
              modules.find(([id]) => id === key)!,
            )}
          </h1>
          {key === "portrait" && (
            <p>
              {phrase(
                locale,
                "Select an approved derivative. Private originals and uploads are managed in Phase 07.",
                "اختر نسخة مشتقة معتمدة. إدارة الأصول الخاصة والرفع ضمن المرحلة 07.",
                "Onaylı bir türev seçin. Özel asıllar ve yüklemeler Aşama 07’de yönetilir.",
              )}
            </p>
          )}
        </div>
      </header>
      {data.success && assets.success && selected ? (
        <StudioEditor
          key={selected.id}
          studio={key}
          locale={locale}
          data={data.data}
          selected={selected}
          media={assets.data.media}
          action={saveStudio.bind(null, locale, key)}
        />
      ) : (
        <p role="status">
          {phrase(
            locale,
            "Studio is temporarily unavailable.",
            "الاستوديو غير متاح مؤقتًا.",
            "Stüdyo geçici olarak kullanılamıyor.",
          )}
        </p>
      )}
    </>
  );
}

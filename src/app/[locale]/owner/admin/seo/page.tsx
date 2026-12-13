import { SeoWorkspace } from "../../../../../components/admin/seo-workspace";
import { saveStudio } from "../../../../../lib/admin/actions";
import { adminRead } from "../../../../../lib/admin/data";
import { referencesSchema } from "../../../../../lib/admin/editorial";
import { phrase } from "../../../../../lib/admin/labels";
import { studioVersions } from "../../../../../lib/admin/studio";
import { ownerLocale } from "../../../../../lib/owner/pages";
import "./seo-workspace.css";

export default async function SeoStudio({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ revision?: string }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const [versions, references, query] = await Promise.all([
    client.rpc("admin_studio_versions", { p_studio: "seo" }),
    client.rpc("admin_references"),
    searchParams,
  ]);
  const data = studioVersions.safeParse(versions.data);
  const assets = referencesSchema.safeParse(references.data);
  if (!data.success || !assets.success) {
    return (
      <p role="status">
        {phrase(
          locale,
          "Studio is temporarily unavailable.",
          "الاستوديو غير متاح مؤقتًا.",
          "Stüdyo geçici olarak kullanılamıyor.",
        )}
      </p>
    );
  }
  const selected =
    data.data.versions.find((row) => row.id === query.revision) ??
    data.data.live;
  return (
    <SeoWorkspace
      locale={locale}
      data={data.data}
      selected={selected}
      media={assets.data.media}
      action={saveStudio.bind(null, locale, "seo")}
    />
  );
}

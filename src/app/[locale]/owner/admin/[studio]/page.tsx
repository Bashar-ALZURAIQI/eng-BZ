import { notFound } from "next/navigation";
import { StudioEditor } from "../../../../../components/admin/studio-editor";
import { VaultUploader } from "../../../../../components/admin/vault-uploader";
import { saveStudio } from "../../../../../lib/admin/actions";
import { adminRead } from "../../../../../lib/admin/data";
import { referencesSchema } from "../../../../../lib/admin/editorial";
import {
  adminHref,
  modules,
  phrase,
  rowLabel,
} from "../../../../../lib/admin/labels";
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
                "Upload a private portrait, or select an approved derivative in the editor.",
                "ارفع صورة شخصية خاصة، أو اختر نسخة مشتقة معتمدة في المحرّر.",
                "Özel bir portre yükleyin veya düzenleyicide onaylı bir türev seçin.",
              )}
            </p>
          )}
        </div>
      </header>
      {key === "portrait" && (
        <>
          <VaultUploader locale={locale} portrait />
          <a
            className="ui-link"
            href={`${adminHref(locale, "vault")}?kind=portrait`}
          >
            {phrase(
              locale,
              "Browse existing portraits in Vault",
              "تصفّح الصور الشخصية الموجودة في الخزنة",
              "Kasadaki portrelere göz at",
            )}
          </a>
        </>
      )}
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

import { z } from "zod";
import { notFound } from "next/navigation";
import { RecordEditor } from "../../../../../../components/admin/record-editor";
import { editEditorial } from "../../../../../../lib/admin/actions";
import { adminRead } from "../../../../../../lib/admin/data";
import {
  adminRecordSchema,
  attachmentReferencesSchema,
  editorialKinds,
  relatedSourceKinds,
  relatedTargetKinds,
  referencesSchema,
} from "../../../../../../lib/admin/editorial";
import { phrase, rowLabel } from "../../../../../../lib/admin/labels";
import { ownerLocale } from "../../../../../../lib/owner/pages";

export default async function EditRecord({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const [record, references, attachmentReferences, search] = await Promise.all([
    client.rpc("admin_record", { p_id: id.data }),
    client.rpc("admin_references"),
    client.rpc("admin_attachment_references"),
    searchParams,
  ]);
  if (!record.error && !record.data) notFound();
  const data = adminRecordSchema.safeParse(record.data);
  const relatedSources: readonly string[] = relatedSourceKinds;
  const relatedChoices =
    data.success && relatedSources.includes(data.data.item.kind)
      ? ((
          await client
            .from("public_content")
            .select("item_id,title")
            .eq("locale", locale)
            .neq("item_id", data.data.item.id)
            .in("kind", relatedTargetKinds)
            .order("title")
            .limit(400)
        ).data?.flatMap(({ item_id: id, title }) =>
          id && title ? [{ id, title }] : [],
        ) ?? [])
      : [];
  const lookup = referencesSchema.safeParse(references.data);
  const attachments = attachmentReferencesSchema.safeParse(
    attachmentReferences.data,
  );
  const saved =
    typeof search.saved === "string" &&
    [
      "save",
      "review",
      "publish",
      "withdraw",
      "archive",
      "restore",
      "restore_version",
    ].includes(search.saved);
  return (
    <>
      <header className="admin-heading">
        <div>
          <h1>
            {data.success
              ? data.data.translations[locale]?.title || data.data.item.slug
              : phrase(
                  locale,
                  "Editorial record",
                  "السجل التحريري",
                  "İçerik kaydı",
                )}
          </h1>
          {data.success && (
            <p>
              {rowLabel(
                locale,
                editorialKinds.find(([key]) => key === data.data.item.kind)!,
              )}{" "}
              · <bdi>{data.data.item.slug}</bdi>
            </p>
          )}
        </div>
      </header>
      {saved && (
        <p role="status">
          {phrase(
            locale,
            "Changes saved.",
            "حُفظت التغييرات.",
            "Değişiklikler kaydedildi.",
          )}
        </p>
      )}
      {data.success && lookup.success && attachments.success ? (
        <RecordEditor
          key={data.data.item.updated_at}
          locale={locale}
          record={data.data}
          references={lookup.data}
          attachmentReferences={attachments.data}
          relatedChoices={relatedChoices}
          action={editEditorial.bind(null, locale, id.data)}
        />
      ) : (
        <p role="status">
          {phrase(
            locale,
            "The record is temporarily unavailable.",
            "السجل غير متاح مؤقتًا.",
            "Kayıt geçici olarak kullanılamıyor.",
          )}
        </p>
      )}
    </>
  );
}

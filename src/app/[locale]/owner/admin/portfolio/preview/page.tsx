import { notFound } from "next/navigation";
import { z } from "zod";
import {
  AudiencePage,
  audiencePreview,
} from "../../../../../../components/public/audience-page";
import { adminRead } from "../../../../../../lib/admin/data";
import { adminHref, phrase } from "../../../../../../lib/admin/labels";
import { ownerLocale } from "../../../../../../lib/owner/pages";

export default async function PreviewPortfolio({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ audience?: string; revision?: string }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const input = z
    .object({
      audience: z.enum(["professional", "academic"]),
      revision: z.uuid(),
    })
    .safeParse(await searchParams);
  if (!input.success) notFound();
  const { audience, revision } = input.data;
  const result = await client.rpc("portfolio_preview", {
    p_audience: audience,
    p_revision: revision,
    p_locale: locale,
  });
  const composition = audiencePreview.safeParse(result.data);
  if (!composition.success) notFound();
  return (
    <>
      <a className="ui-link" href={adminHref(locale, "portfolio")}>
        {phrase(
          locale,
          "Back to audience revisions",
          "العودة إلى إصدارات الجمهور",
          "Kitle sürümlerine dön",
        )}
      </a>
      <AudiencePage
        locale={locale}
        audience={audience}
        composition={composition.data}
      />
    </>
  );
}

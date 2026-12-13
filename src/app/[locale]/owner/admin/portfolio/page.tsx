import { z } from "zod";
import { PortfolioStudio } from "../../../../../components/admin/portfolio-studio";
import "../content/studio.css";
import "./portfolio-studio.css";
import { adminRead } from "../../../../../lib/admin/data";
import {
  activatePortfolio,
  publishPortfolio,
} from "../../../../../lib/admin/portfolio-actions";
import { ownerLocale } from "../../../../../lib/owner/pages";

const state = z.object({
  revision: z.uuid().nullable(),
  records: z.array(z.uuid()).nullable(),
  featured: z.array(z.uuid()).nullable(),
  cv_attachment: z.uuid().nullable(),
  choices: z.array(
    z.object({
      item_id: z.uuid(),
      title: z.string(),
      kind: z.string(),
      featured: z.boolean(),
    }),
  ),
});
const history = z.array(
  z.object({
    id: z.uuid(),
    created_at: z.iso.datetime({ offset: true }),
    is_draft: z.boolean(),
    based_on: z.uuid().nullable(),
  }),
);

export default async function PortfolioAdmin({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ published?: string; audience?: string }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const { published, audience: initialAudience } = await searchParams;
  const audiences = ["professional", "academic"] as const;
  const selections = await Promise.all(
    audiences.map(async (audience) => ({
      audience,
      publication: state.safeParse(
        (
          await client.rpc("portfolio_audience_state", {
            p_audience: audience,
            p_locale: locale,
          })
        ).data,
      ),
    })),
  );
  const histories = await Promise.all(
    audiences.map(
      async (audience) =>
        history.safeParse(
          (await client.rpc("portfolio_history", { p_audience: audience }))
            .data,
        ).data ?? [],
    ),
  );
  const profiles = selections.flatMap(({ publication }) =>
    publication.success
      ? publication.data.choices.filter(({ kind }) => kind === "profile")
      : [],
  );
  const cvChoices = profiles.length
    ? ((
        await client
          .from("public_content_attachments")
          .select("id,content_item_id")
          .eq("mime_type", "application/pdf")
          .eq("access", "public_download")
          .in("content_item_id", [
            ...new Set(profiles.map(({ item_id }) => item_id)),
          ])
          .order("sort_order")
          .order("id")
      ).data ?? [])
    : [];
  return (
    <PortfolioStudio
      locale={locale}
      published={published}
      initialAudience={
        initialAudience === "academic" ? "academic" : "professional"
      }
      data={selections.map(({ audience, publication }, index) => ({
        audience,
        state: publication.data ?? null,
        history: histories[index],
      }))}
      cvChoices={cvChoices}
      save={publishPortfolio.bind(null, locale)}
      activate={activatePortfolio.bind(null, locale)}
    />
  );
}

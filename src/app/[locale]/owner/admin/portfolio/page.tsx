import { z } from "zod";
import { AdminForm } from "../../../../../components/admin/form";
import { adminRead } from "../../../../../lib/admin/data";
import { phrase } from "../../../../../lib/admin/labels";
import { publishPortfolio } from "../../../../../lib/admin/portfolio-actions";
import {
  audienceKinds,
  portfolioTitles,
} from "../../../../../lib/content/portfolio";
import { ownerLocale } from "../../../../../lib/owner/pages";

const state = z.object({
  revision: z.uuid().nullable(),
  records: z.array(z.uuid()).nullable(),
  choices: z.array(
    z.object({ item_id: z.uuid(), title: z.string(), kind: z.string() }),
  ),
});

export default async function PortfolioAdmin({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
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
  return (
    <>
      <header className="admin-heading">
        <h1>
          {phrase(
            locale,
            "Portfolio audiences",
            "جمهور الملف الشخصي",
            "Portföy kitleleri",
          )}
        </h1>
        <a
          className="ui-link"
          href={`/${locale}/owner/admin/portfolio/inventory`}
        >
          {phrase(
            locale,
            "Content readiness",
            "جاهزية المحتوى",
            "İçerik hazırlığı",
          )}
        </a>
      </header>
      {selections.map(({ audience, publication }) => {
        const allowed: readonly string[] = [
          "profile",
          ...audienceKinds[audience],
        ];
        if (!publication.success)
          return (
            <p role="status" key={audience}>
              {phrase(
                locale,
                "Selection is unavailable.",
                "التحديد غير متاح.",
                "Seçim kullanılamıyor.",
              )}
            </p>
          );
        const rows = publication.data.choices.filter(({ kind }) =>
          allowed.includes(kind),
        );
        return (
          <section className="admin-card" key={audience}>
            <h2>{portfolioTitles[audience][locale]}</h2>
            <AdminForm
              locale={locale}
              action={publishPortfolio.bind(null, locale)}
              submit={phrase(
                locale,
                "Publish selection",
                "نشر التحديد",
                "Seçimi yayımla",
              )}
            >
              <input type="hidden" name="audience" value={audience} />
              <input
                type="hidden"
                name="revision"
                value={publication.data.revision ?? ""}
              />
              {rows.map(({ item_id, title }, index) => {
                const position =
                  publication.data.records?.indexOf(item_id) ?? -1;
                return (
                  <fieldset key={item_id}>
                    <legend>{title}</legend>
                    <label>
                      <input
                        type="checkbox"
                        name="record"
                        value={item_id}
                        defaultChecked={position >= 0}
                      />
                      {phrase(locale, "Include", "تضمين", "Dahil et")}
                    </label>
                    <label>
                      {phrase(locale, "Order", "الترتيب", "Sıra")}
                      <input
                        type="number"
                        name={`order-${item_id}`}
                        min={1}
                        max={200}
                        defaultValue={position >= 0 ? position + 1 : index + 1}
                      />
                    </label>
                  </fieldset>
                );
              })}
            </AdminForm>
          </section>
        );
      })}
    </>
  );
}

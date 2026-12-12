import { z } from "zod";
import { AdminForm } from "../../../../../components/admin/form";
import { adminRead } from "../../../../../lib/admin/data";
import { phrase } from "../../../../../lib/admin/labels";
import {
  activatePortfolio,
  publishPortfolio,
} from "../../../../../lib/admin/portfolio-actions";
import {
  audienceKinds,
  portfolioTitles,
} from "../../../../../lib/content/portfolio";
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
  searchParams: Promise<{ published?: string }>;
}) {
  const locale = await ownerLocale(params);
  const { client } = await adminRead(locale);
  const { published } = await searchParams;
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
      {selections.map(({ audience, publication }, index) => {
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
          <section
            className="admin-card"
            key={`${audience}:${publication.data.revision ?? "empty"}`}
          >
            <h2>{portfolioTitles[audience][locale]}</h2>
            {published === audience && (
              <p role="status">
                {phrase(
                  locale,
                  "Selection published.",
                  "نُشر التحديد.",
                  "Seçim yayımlandı.",
                )}
              </p>
            )}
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
              <label>
                {phrase(
                  locale,
                  "Approved public CV download",
                  "تنزيل السيرة الذاتية المعتمدة",
                  "Onaylı herkese açık CV indirmesi",
                )}
                <select
                  name="cv"
                  defaultValue={publication.data.cv_attachment ?? ""}
                >
                  <option value="">
                    {phrase(
                      locale,
                      "No public CV download",
                      "بدون تنزيل عام للسيرة الذاتية",
                      "Herkese açık CV indirmesi yok",
                    )}
                  </option>
                  {cvChoices.map(({ id, content_item_id }) => (
                    <option value={id ?? ""} key={id}>
                      {
                        profiles.find(
                          ({ item_id }) => item_id === content_item_id,
                        )?.title
                      }{" "}
                      · {id?.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </label>
              {rows.map(({ item_id, title, featured }, index) => {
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
                      <input
                        type="checkbox"
                        name="featured"
                        value={item_id}
                        defaultChecked={
                          publication.data.featured?.includes(item_id) ??
                          (position >= 0 && featured)
                        }
                      />
                      {phrase(locale, "Feature", "تمييز", "Öne çıkar")}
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
              <button
                className="ui-button ui-button--outline"
                name="mode"
                value="draft"
                type="submit"
              >
                {phrase(
                  locale,
                  "Save and preview draft",
                  "حفظ المسودة ومعاينتها",
                  "Taslağı kaydet ve önizle",
                )}
              </button>
            </AdminForm>
            {histories[index].length > 0 && (
              <details>
                <summary>
                  {phrase(
                    locale,
                    "Audience revision history",
                    "سجل إصدارات الجمهور",
                    "Kitle sürüm geçmişi",
                  )}
                </summary>
                <ul>
                  {histories[index].map(
                    ({ id, created_at, is_draft, based_on }) => (
                      <li key={id}>
                        <a
                          className="ui-link"
                          href={`/${locale}/owner/admin/portfolio/preview?audience=${audience}&revision=${id}`}
                        >
                          {is_draft
                            ? phrase(
                                locale,
                                "Preview draft",
                                "معاينة المسودة",
                                "Taslağı önizle",
                              )
                            : phrase(
                                locale,
                                "Preview published revision",
                                "معاينة الإصدار المنشور",
                                "Yayımlanan sürümü önizle",
                              )}
                          {" · "}
                          <time dateTime={created_at}>
                            {new Intl.DateTimeFormat(locale, {
                              dateStyle: "medium",
                              timeStyle: "short",
                              timeZone: "UTC",
                            }).format(new Date(created_at))}
                          </time>
                        </a>
                        {id !== publication.data.revision &&
                          (!is_draft ||
                            based_on === publication.data.revision) && (
                            <AdminForm
                              locale={locale}
                              action={activatePortfolio.bind(null, locale)}
                              submit={
                                is_draft
                                  ? phrase(
                                      locale,
                                      "Publish this draft",
                                      "نشر هذه المسودة",
                                      "Bu taslağı yayımla",
                                    )
                                  : phrase(
                                      locale,
                                      "Restore this revision",
                                      "استعادة هذا الإصدار",
                                      "Bu sürümü geri yükle",
                                    )
                              }
                              secondary
                            >
                              <input
                                type="hidden"
                                name="audience"
                                value={audience}
                              />
                              <input
                                type="hidden"
                                name="selection"
                                value={id}
                              />
                              <input
                                type="hidden"
                                name="revision"
                                value={publication.data.revision ?? ""}
                              />
                            </AdminForm>
                          )}
                      </li>
                    ),
                  )}
                </ul>
              </details>
            )}
          </section>
        );
      })}
    </>
  );
}

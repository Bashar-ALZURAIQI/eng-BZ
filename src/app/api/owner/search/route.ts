import { adminHref, rowLabel } from "../../../../lib/admin/labels";
import { editorialKinds } from "../../../../lib/admin/editorial";
import { searchInput, searchRows } from "../../../../lib/content/search";
import { readOwnerAccess } from "../../../../lib/owner/authorization";

export async function GET(request: Request) {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
  };
  const owner = await readOwnerAccess();
  if (owner.status !== "aal2")
    return Response.json(
      { results: [], more: false },
      { status: 403, headers },
    );
  const input = searchInput.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!input.success)
    return Response.json(
      { results: [], more: false },
      { status: 400, headers },
    );
  const { locale, q, offset } = input.data;
  const response = await owner.client.rpc("search_owner", {
    p_locale: locale,
    p_query: q,
    p_offset: offset,
  });
  const rows = searchRows.safeParse(response.data);
  if (response.error || !rows.success)
    return Response.json(
      { results: [], more: false },
      { status: 503, headers },
    );
  return Response.json(
    {
      results: rows.data.slice(0, 12).flatMap((row) => {
        const kind = editorialKinds.find(([kind]) => kind === row.kind);
        return kind
          ? [
              {
                title: row.title || row.slug,
                href: adminHref(locale, `content/${row.item_id}`),
                category: rowLabel(locale, kind),
                excerpt: row.excerpt,
              },
            ]
          : [];
      }),
      more: rows.data.length > 12 && offset < 240,
    },
    { headers },
  );
}

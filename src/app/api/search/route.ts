import {
  searchInput,
  normalizeSearch,
  searchRows,
} from "../../../lib/content/search";
import {
  portfolioTitles,
  recordDetailPath,
} from "../../../lib/content/portfolio";
import { editorialKinds } from "../../../lib/admin/editorial";
import { rowLabel, phrase } from "../../../lib/admin/labels";
import { messages } from "../../../lib/messages";
import { localeHref, navigation } from "../../../lib/site";
import { publishedDataEnabled } from "../../../lib/supabase/publication";
import { createPublicSupabaseClient } from "../../../lib/supabase/server";
import { loadBusinessCard } from "../../../lib/content/business-card-data";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  const { searchParams } = new URL(request.url);
  const input = searchInput.safeParse(Object.fromEntries(searchParams));
  if (!input.success)
    return Response.json(
      { results: [], more: false },
      { status: 400, headers },
    );
  const { locale, q, offset } = input.data;
  const normalized = normalizeSearch(q);
  if (normalized.length < 2)
    return Response.json({ results: [], more: false }, { headers });
  const page = phrase(locale, "Page", "صفحة", "Sayfa");
  const card = {
    title: phrase(locale, "Digital card", "البطاقة الرقمية", "Dijital kart"),
    href: "/card",
  };
  const pages = [
    ...navigation.map(({ key, href }) => ({
      title: messages[locale].groups[key],
      href,
    })),
    ...(["professional", "academic", "skills"] as const).map((kind) => ({
      title: portfolioTitles[kind][locale],
      href: `/${kind}`,
    })),
    {
      title: phrase(locale, "Gallery", "المعرض", "Galeri"),
      href: "/journey/gallery",
    },
    ...(normalizeSearch(card.title).includes(normalized) &&
    (await loadBusinessCard(locale))
      ? [card]
      : []),
  ]
    .filter(({ title }) => normalizeSearch(title).includes(normalized))
    .map((entry) => ({
      ...entry,
      href: localeHref(locale, entry.href),
      category: page,
      excerpt: null,
    }));
  const results = publishedDataEnabled()
    ? await createPublicSupabaseClient().rpc("search_published", {
        p_locale: locale,
        p_query: q,
        p_offset: Math.max(0, offset - pages.length),
      })
    : null;
  if (results?.error)
    return Response.json(
      { results: [], more: false },
      { status: 503, headers },
    );
  const editorial = (searchRows.safeParse(results?.data).data ?? []).flatMap(
    (row) => {
      const kind = editorialKinds.find(([kind]) => kind === row.kind);
      if (!row.title || !kind) return [];
      const destinations =
        row.kind === "profile"
          ? ["/about"]
          : [
              recordDetailPath(row.kind, row.slug) ??
                `/journey#record-${row.kind}-${row.slug}`,
            ];
      return destinations.map((href) => ({
        title: row.title,
        href: localeHref(locale, href),
        category: rowLabel(locale, kind),
        excerpt: row.excerpt,
      }));
    },
  );
  const combined = [...pages.slice(offset), ...editorial];
  return Response.json(
    {
      results: combined.slice(0, 12),
      more: combined.length > 12 && offset < 240,
    },
    { headers },
  );
}

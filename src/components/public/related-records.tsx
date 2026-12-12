import { createPublicSupabaseClient } from "../../lib/supabase/server";
import { z } from "zod";
import type { Locale } from "../../lib/locales";
import { localeHref } from "../../lib/site";
import { recordDetailPath } from "../../lib/content/portfolio";

const related = z.array(
  z.object({
    source_id: z.uuid(),
    target_id: z.uuid(),
    kind: z.string(),
    slug: z.string(),
    title: z.string(),
  }),
);
type Related = z.infer<typeof related>;

export async function loadRelatedRecords(
  locale: Locale,
  sources: (string | null)[],
) {
  const ids = [...new Set(sources.filter((id): id is string => id !== null))];
  if (!ids.length) return [];
  const client = createPublicSupabaseClient();
  return (
    await Promise.all(
      Array.from({ length: Math.ceil(ids.length / 100) }, (_, index) =>
        client.rpc("portfolio_related_records", {
          p_sources: ids.slice(index * 100, (index + 1) * 100),
          p_locale: locale,
        }),
      ),
    )
  ).flatMap(({ data }) => related.safeParse(data).data ?? []);
}

export function RelatedRecords({
  locale,
  records,
}: {
  locale: Locale;
  records: Related;
}) {
  if (!records.length) return null;
  const label = {
    en: "Related records",
    ar: "السجلات ذات الصلة",
    tr: "İlgili kayıtlar",
  }[locale];
  return (
    <ul aria-label={label}>
      {records.map(({ target_id, kind, slug, title }) => {
        const href =
          recordDetailPath(kind, slug) ??
          (kind === "experience" || kind === "conference"
            ? `/journey#record-${kind}-${slug}`
            : null);
        return (
          <li key={target_id}>
            {href ? (
              <a className="ui-link" href={localeHref(locale, href)}>
                <bdi>{title}</bdi>
              </a>
            ) : (
              <bdi>{title}</bdi>
            )}
          </li>
        );
      })}
    </ul>
  );
}

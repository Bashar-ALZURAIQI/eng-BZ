import "server-only";

import { cache } from "react";
import type { Locale } from "../locales";
import { publishedDataEnabled } from "../supabase/publication";
import { createPublicSupabaseClient } from "../supabase/server";

export const detailKinds = {
  credentials: ["credential", "achievement"],
  research: ["research", "publication", "article"],
} as const;
export type DetailGroup = keyof typeof detailKinds;

export const loadPortfolioDetail = cache(
  async (locale: Locale, group: DetailGroup, slug: string) => {
    if (
      !publishedDataEnabled() ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      slug.length > 100
    )
      return null;
    const client = createPublicSupabaseClient();
    const { data, error } = await client
      .from("public_content")
      .select("item_id,kind,title,summary,body")
      .eq("locale", locale)
      .eq("slug", slug)
      .in("kind", detailKinds[group])
      .maybeSingle();
    if (error || !data?.item_id || !data.title) return null;
    const id = data.item_id;
    const common = { ...data, item_id: id, title: data.title };
    switch (data.kind) {
      case "achievement": {
        const { data: fields } = await client
          .from("public_achievements")
          .select("issuer,awarded_at,verification")
          .eq("id", id)
          .eq("locale", locale)
          .maybeSingle();
        return { ...common, achievement: fields };
      }
      case "credential": {
        const { data: fields } = await client
          .from("public_credentials")
          .select(
            "category,issuer,issued_at,expires_at,credential_id,verification,verification_url",
          )
          .eq("id", id)
          .eq("locale", locale)
          .maybeSingle();
        return { ...common, credential: fields };
      }
      case "research": {
        const { data: fields } = await client
          .from("public_research")
          .select(
            "maturity,started_at,completed_at,venue,collaboration,verification",
          )
          .eq("id", id)
          .eq("locale", locale)
          .maybeSingle();
        return { ...common, research: fields };
      }
      case "publication": {
        const { data: fields } = await client
          .from("public_publications")
          .select("doi,url,venue,published_at,verification")
          .eq("id", id)
          .eq("locale", locale)
          .maybeSingle();
        return { ...common, publication: fields };
      }
      case "article": {
        const { data: fields } = await client
          .from("public_articles")
          .select("topic,canonical_url,published_at,verification")
          .eq("id", id)
          .eq("locale", locale)
          .maybeSingle();
        return { ...common, article: fields };
      }
      default:
        return common;
    }
  },
);

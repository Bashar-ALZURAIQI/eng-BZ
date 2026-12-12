import "server-only";

import { cache } from "react";
import { fetchPublishedAppearance } from "../design/repository";
import { fetchPublishedSeo } from "../seo/repository";
import { createPublicSupabaseClient } from "./server";
import { readContentProvider } from "./content-adapter";
import type { Locale } from "../locales";
import type { Database } from "./database.types";

export function publishedDataEnabled() {
  return readContentProvider() === "supabase";
}

export const loadPublishedAppearance = cache(async () => {
  if (!publishedDataEnabled()) return null;
  try {
    return (
      (await fetchPublishedAppearance(createPublicSupabaseClient()))?.config ??
      null
    );
  } catch {
    return null;
  }
});

export const loadPublishedSeo = cache(async () => {
  if (!publishedDataEnabled()) return null;
  try {
    return (
      (await fetchPublishedSeo(createPublicSupabaseClient()))?.config ?? null
    );
  } catch {
    return null;
  }
});

export const loadPublishedProject = cache(
  async (locale: Locale, slug: string) => {
    if (!publishedDataEnabled()) return null;
    try {
      const { data } = await createPublicSupabaseClient()
        .from("public_projects")
        .select("id,slug,locale,title,summary,body,repository_url,live_url")
        .eq("locale", locale)
        .eq("slug", slug)
        .maybeSingle();
      return data;
    } catch {
      return null;
    }
  },
);

export const loadPublishedRecords = cache(
  async (
    locale: Locale,
    kinds: Database["app"]["Enums"]["content_kind"][],
    featuredIds?: readonly string[],
  ) => {
    if (!publishedDataEnabled()) return [];
    try {
      const query = createPublicSupabaseClient()
        .from("public_content")
        .select("item_id,kind,slug,title,summary,featured")
        .eq("locale", locale)
        .in("kind", kinds)
        .order("sort_order")
        .limit(100);
      if (featuredIds?.length) query.in("item_id", featuredIds);
      else if (featuredIds) query.eq("featured", true);
      const { data } = await query;
      const records = data ?? [];
      if (featuredIds?.length)
        return featuredIds.flatMap((id) =>
          records.filter((entry) => entry.item_id === id),
        );
      return records;
    } catch {
      return [];
    }
  },
);

export async function loadPublishedAttachments(itemIds: string[]) {
  if (!publishedDataEnabled() || !itemIds.length) return [];
  const { data } = await createPublicSupabaseClient()
    .from("public_content_attachments")
    .select("id,content_item_id,media_asset_id,mime_type")
    .in("content_item_id", itemIds)
    .order("sort_order")
    .order("id");
  return data ?? [];
}

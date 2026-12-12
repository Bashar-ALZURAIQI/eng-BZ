import "server-only";

import type { Locale } from "../locales";
import { resolveSiteOrigin } from "../seo/seo";
import { publishedDataEnabled } from "../supabase/publication";
import { createPublicSupabaseClient } from "../supabase/server";
import { publishedCard } from "./business-card";

export function cardDestination(locale: Locale) {
  return new URL(`/${locale}/card`, resolveSiteOrigin()).href;
}

export async function loadBusinessCard(locale: Locale) {
  if (!publishedDataEnabled()) return null;
  const response = await createPublicSupabaseClient().rpc(
    "business_card_read",
    { p_locale: locale },
  );
  return publishedCard.safeParse(response.data).data ?? null;
}

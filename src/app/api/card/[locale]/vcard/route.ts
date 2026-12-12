import { vCard } from "../../../../../lib/content/business-card";
import {
  cardDestination,
  loadBusinessCard,
} from "../../../../../lib/content/business-card-data";
import { isLocale } from "../../../../../lib/locales";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string }> },
) {
  const { locale } = await params;
  const headers = new Headers({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex",
  });
  const card = isLocale(locale) ? await loadBusinessCard(locale) : null;
  if (!card || !isLocale(locale))
    return new Response(null, { status: 404, headers });
  headers.set("Content-Type", "text/vcard; charset=utf-8");
  headers.set("Content-Disposition", 'attachment; filename="eng-bz.vcf"');
  return new Response(
    vCard(card, new URL(`/${locale}`, cardDestination(locale)).href),
    { headers },
  );
}

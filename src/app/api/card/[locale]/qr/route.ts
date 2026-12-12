import { encodeQR } from "qr";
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
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
  });
  if (!isLocale(locale) || !(await loadBusinessCard(locale)))
    return new Response(null, { status: 404, headers });
  headers.set("Content-Type", "image/svg+xml; charset=utf-8");
  const symbol = encodeQR(cardDestination(locale), "svg", { border: 4 });
  const image = symbol.replace(
    /^<svg[^>]*>/,
    '$&<rect width="100%" height="100%" fill="#fff"/>',
  );
  return new Response(image, { headers });
}

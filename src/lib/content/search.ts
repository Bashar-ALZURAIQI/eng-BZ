import { z } from "zod";

export const searchInput = z.object({
  locale: z.enum(["en", "ar", "tr"]),
  q: z.string().trim().min(2).max(120),
  offset: z.coerce.number().int().min(0).max(240).default(0),
});
export const searchRows = z
  .array(
    z.object({
      item_id: z.uuid(),
      kind: z.string(),
      slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      title: z.string().nullable(),
      excerpt: z.string().nullable(),
    }),
  )
  .max(13);

export const searchResult = z.object({
  href: z.string().startsWith("/"),
  title: z.string(),
  category: z.string(),
  excerpt: z.string().nullable(),
});
export const searchResponse = z.object({
  results: z.array(searchResult).max(12),
  more: z.boolean(),
});
export type SearchResult = z.infer<typeof searchResult>;

export function normalizeSearch(value: string) {
  return value
    .normalize("NFKC")
    .replace(/[İIı]/g, "i")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[ـ\u064b-\u065f\u0670\u0307]/g, "")
    .toLowerCase();
}

import { z } from "zod";

export const cardFields = [
  "title",
  "organization",
  "bio",
  "email",
  "phone",
  "links",
  "portfolio",
] as const;
const optionalCopy = z.object({
  title: z.string().max(180).optional(),
  organization: z.string().max(180).optional(),
  bio: z.string().max(800).optional(),
});
const phone = z.string().regex(/^\+[1-9]\d{6,14}$/);
export const cardVariants = [
  "editorial",
  "compact",
  "profile",
  "centered",
  "technical",
  "signature",
] as const;
export const cardConfig = z.object({
  variant: z.enum(cardVariants),
  order: z
    .array(z.enum(cardFields))
    .max(cardFields.length)
    .refine((fields) => new Set(fields).size === fields.length),
  translations: z.object({
    en: optionalCopy,
    ar: optionalCopy,
    tr: optionalCopy,
  }),
  email: z.boolean(),
  phone: phone.nullable(),
  links: z.boolean(),
  portfolio: z.boolean(),
  portrait: z.boolean(),
});
export const publishedCard = z.object({
  id: z.uuid(),
  name: z.string(),
  fields: optionalCopy,
  order: cardConfig.shape.order,
  variant: cardConfig.shape.variant,
  portrait: z.boolean(),
  portfolio: z.boolean(),
  email: z.email().nullable(),
  phone: phone.nullable(),
  links: z.array(z.object({ label: z.string(), url: z.string() })),
});
export type PublishedCard = z.infer<typeof publishedCard>;

function escapeText(text: string) {
  return text
    .replace(/[\\;,]/g, "\\$&")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "");
}

function fold(line: string) {
  const encoder = new TextEncoder();
  let bytes = 0;
  let value = "";
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      value += "\r\n ";
      bytes = 1;
    }
    value += char;
    bytes += size;
  }
  return value;
}

export function vCard(card: PublishedCard, portfolioUrl: string) {
  const textFields = [
    ["TITLE", card.fields.title],
    ["ORG", card.fields.organization],
    ["NOTE", card.fields.bio],
    ["EMAIL", card.email],
  ].flatMap(([field, value]) =>
    value ? [`${field}:${escapeText(value)}`] : [],
  );
  const links = card.links
    .map(({ url }) => url)
    .filter((url) =>
      /^https:\/\/[a-z0-9.-]+(?::\d+)?(?:[/?#][^\s\\\u0000-\u001f\u007f]*)?$/i.test(
        url,
      ),
    );
  if (card.portfolio) links.unshift(portfolioUrl);
  return [
    "BEGIN:VCARD",
    "VERSION:4.0",
    `FN:${escapeText(card.name)}`,
    ...textFields,
    ...(card.phone ? [`TEL;VALUE=uri:tel:${card.phone}`] : []),
    ...links.map((url) => `URL:${url}`),
    "END:VCARD",
    "",
  ]
    .map(fold)
    .join("\r\n");
}

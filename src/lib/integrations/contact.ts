import { createHmac } from "node:crypto";
import { z } from "zod";

export const inquiryCategories = [
  "professional",
  "employment",
  "research",
  "academic_collaboration",
  "project_collaboration",
  "general",
] as const;

const singleLine = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\u0000-\u001f\u007f]+$/);

export const inquiry = z.object({
  id: z.uuid(),
  locale: z.enum(["en", "ar", "tr"]),
  category: z.enum(inquiryCategories),
  name: singleLine(120),
  email: z.string().trim().max(254).pipe(z.email()),
  subject: singleLine(200),
  body: z
    .string()
    .trim()
    .min(1)
    .max(8000)
    .regex(/^[^\u0000]+$/),
});

export function signInquiry(
  key: string,
  value: z.infer<typeof inquiry>,
  issued: number,
) {
  const fields = [
    "contact.intake.v1",
    value.id,
    value.locale,
    value.category,
    value.name,
    value.email,
    value.subject,
    value.body,
    String(issued),
  ];
  const message = fields
    .map((field) => `${Buffer.byteLength(field)}:${field}`)
    .join("");
  return createHmac("sha256", Buffer.from(key, "hex"))
    .update(message)
    .digest("hex");
}

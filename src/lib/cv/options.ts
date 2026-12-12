import { z } from "zod";

export const sectionKeys = [
  "education",
  "experience",
  "project",
  "credential",
  "achievement",
  "research",
  "publication",
  "skill",
  "volunteering",
  "language",
] as const;

export const cvSection = z.object({
  key: z.enum(sectionKeys),
  visible: z.boolean(),
});

export const cvLink = z.object({
  label: z.string().trim().min(1).max(120),
  url: z
    .url()
    .max(2048)
    .refine((value) => {
      const url = new URL(value);
      return (
        ["https:", "mailto:", "tel:"].includes(url.protocol) &&
        !url.username &&
        !url.password
      );
    }),
});

export const cvDraftOptions = z.object({
  position: z.string().trim().max(120).optional(),
  location: z.string().trim().max(120).optional(),
  portrait: z.uuid().optional(),
  links: z.array(cvLink).max(16).optional(),
  sectionLayout: z.array(cvSection).max(sectionKeys.length).optional(),
  descriptions: z.record(z.uuid(), z.string().max(2000)).optional(),
  professionalLinkIds: z.array(z.uuid()).max(12).optional(),
  resolvedLinks: z.array(cvLink).max(12).optional(),
  manualRecords: z
    .record(
      z.uuid(),
      z.object({
        locale: z.enum(["en", "ar", "tr"]),
        title: z.string().trim().min(1).max(200),
        summary: z.string().trim().min(1).max(2000),
        reviewed: z.literal(true),
      }),
    )
    .optional(),
});

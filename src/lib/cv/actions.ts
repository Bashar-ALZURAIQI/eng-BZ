"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AdminResult } from "../admin/actions";
import type { Locale } from "../locales";
import { ownerMutation } from "../owner/authorization";
import { cvDraftOptions, sectionKeys } from "./options";

export async function changeCv(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const action = z
    .enum(["create", "save", "duplicate", "archive", "restore", "approve"])
    .safeParse(form.get("action"));
  if (!action.success) return { state: "invalid" };
  const selection = z
    .object({ id: z.uuid(), expected: z.iso.datetime({ offset: true }) })
    .safeParse({
      id: form.get("id"),
      expected: form.get("expected"),
    });
  if (action.data !== "create" && !selection.success)
    return { state: "invalid" };
  const values = z
    .object({
      name: z.string().trim().min(1).max(120),
      target: z.string().trim().min(1).max(120),
      locale: z.enum(["en", "ar", "tr"]),
      template: z.enum([
        "technical",
        "ats",
        "academic",
        "signature",
        "editorial",
        "compact",
      ]),
      summary: z.string().trim().max(4000),
    })
    .safeParse({
      name: form.get("name"),
      target: form.get("target"),
      locale: form.get("locale"),
      template: form.get("template"),
      summary: form.get("summary"),
    });
  if (["create", "save"].includes(action.data) && !values.success)
    return { state: "invalid" };
  const records = z.array(z.uuid()).max(100).safeParse(form.getAll("records"));
  const professional = z
    .array(z.uuid())
    .max(12)
    .safeParse(form.getAll("professionalLinks"));
  const typedSections = sectionKeys.map((key) => ({
    key,
    visible: form.has(`include-${key}`),
    position: Number(form.get(`position-${key}`)),
  }));
  const layout = form.has("customSections")
    ? typedSections
        .sort((a, b) => a.position - b.position)
        .map(({ key, visible }) => ({ key, visible }))
    : undefined;
  const email = z.email().safeParse(form.get("contactEmail"));
  const telephone = z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{6,35}$/)
    .safeParse(form.get("contactPhone"));
  const website = z
    .url({ protocol: /^https$/ })
    .safeParse(form.get("contactWebsite"));
  const textField = (name: string) => String(form.get(name) ?? "").trim();
  if (
    values.success &&
    (!records.success ||
      !professional.success ||
      (textField("contactEmail") && !email.success) ||
      (textField("contactPhone") && !telephone.success) ||
      (textField("contactWebsite") && !website.success))
  )
    return { state: "invalid" };
  const options = cvDraftOptions.safeParse({
    portrait: textField("portrait") || undefined,
    position: textField("position"),
    location: textField("location"),
    links: [
      ...(email.success
        ? [{ label: email.data, url: `mailto:${email.data}` }]
        : []),
      ...(telephone.success
        ? [
            {
              label: telephone.data,
              url: `tel:${telephone.data.replace(/[ ()-]/g, "")}`,
            },
          ]
        : []),
      ...(website.success ? [{ label: website.data, url: website.data }] : []),
    ],
    sectionLayout: layout,
    professionalLinkIds: professional.success
      ? [...new Set(professional.data)]
      : [],
    manualRecords:
      records.success &&
      values.success &&
      form.get("sourceLocale") === values.data.locale
        ? Object.fromEntries(
            records.data.flatMap((id) =>
              form.has(`reviewed-${id}`)
                ? [
                    [
                      id,
                      {
                        locale: values.data.locale,
                        title: textField(`title-${id}`),
                        summary: textField(`manual-${id}`),
                        reviewed: true,
                      },
                    ],
                  ]
                : [],
            ),
          )
        : {},
    descriptions:
      records.success &&
      values.success &&
      form.get("sourceLocale") === values.data.locale
        ? Object.fromEntries(
            records.data.flatMap((id) => {
              const description = textField(`description-${id}`);
              return description ? [[id, description]] : [];
            }),
          )
        : {},
  });
  if (values.success && !options.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const root = `/${locale}/owner/admin/cv`;

  if (action.data === "approve" && selection.success) {
    const result = await owner.client.rpc("cv_approve", {
      p_id: selection.data.id,
      p_expected: selection.data.expected,
    });
    if (result.error)
      return { state: result.error.code === "40001" ? "conflict" : "invalid" };
    revalidatePath(root);
    return { state: "saved" };
  }

  const result = await owner.client.rpc("cv_change_profile", {
    p_action: action.data,
    p_id: selection.success
      ? selection.data.id
      : "00000000-0000-0000-0000-000000000000",
    p_expected: selection.success
      ? selection.data.expected
      : "1970-01-01T00:00:00Z",
    p_values:
      values.success && options.success && records.success
        ? {
            name: values.data.name,
            target: values.data.target,
            locale: values.data.locale,
            template: values.data.template,
            config: {
              summary: values.data.summary,
              ...options.data,
              recordIds: [...new Set(records.data)],
            },
          }
        : {},
  });
  if (result.error || !result.data)
    return { state: result.error?.code === "40001" ? "conflict" : "invalid" };
  revalidatePath(root);
  redirect(`${root}?id=${result.data}`);
}

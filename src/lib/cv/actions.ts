"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AdminResult } from "../admin/actions";
import type { Locale } from "../locales";
import { ownerMutation } from "../owner/authorization";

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
    p_values: values.success
      ? {
          name: values.data.name,
          target: values.data.target,
          locale: values.data.locale,
          template: values.data.template,
          config: {
            summary: values.data.summary,
            recordIds: form
              .getAll("records")
              .filter(
                (value): value is string =>
                  typeof value === "string" &&
                  z.uuid().safeParse(value).success,
              )
              .slice(0, 100),
          },
        }
      : {},
  });
  if (result.error || !result.data)
    return { state: result.error?.code === "40001" ? "conflict" : "invalid" };
  revalidatePath(root);
  redirect(`${root}?id=${result.data}`);
}

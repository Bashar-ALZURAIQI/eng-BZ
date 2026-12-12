"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AdminResult } from "../admin/actions";
import type { Locale } from "../locales";
import { ownerMutation } from "../owner/authorization";

export async function authorizePdfAttachment(
  locale: Locale,
  id: string,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const expected = z.iso
    .datetime({ offset: true })
    .safeParse(form.get("expected"));
  if (
    !z.uuid().safeParse(id).success ||
    !expected.success ||
    form.get("confirm") !== "on"
  )
    return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const { data, error } = await owner.client.rpc(
    "admin_authorize_pdf_attachment",
    {
      p_id: id,
      p_expected: expected.data,
    },
  );
  if (error || !data)
    return { state: error?.code === "40001" ? "conflict" : "blocked" };
  revalidatePath(`/${locale}/owner/admin/vault/${id}`);
  return { state: "saved" };
}

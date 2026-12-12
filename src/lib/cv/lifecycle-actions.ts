"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AdminResult } from "../admin/actions";
import type { Locale } from "../locales";
import { ownerMutation } from "../owner/authorization";

const identity = z.object({
  id: z.uuid(),
  expected: z.iso.datetime({ offset: true }),
});

export async function changeCvVersion(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const input = identity
    .extend({
      action: z.enum(["restore", "duplicate"]),
      version: z.uuid(),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const change = await owner.client.rpc("cv_version_action", {
    p_id: input.data.id,
    p_version: input.data.version,
    p_expected: input.data.expected,
    p_action: input.data.action,
  });
  if (change.error || !change.data)
    return { state: change.error?.code === "40001" ? "conflict" : "blocked" };
  const root = `/${locale}/owner/admin/cv`;
  revalidatePath(root);
  redirect(`${root}?id=${change.data}`);
}

export async function deleteCvDraft(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const input = identity
    .extend({
      confirmation: z.literal("DELETE"),
      factor: z.uuid(),
      code: z.string().regex(/^\d{6}$/),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const verified = await owner.client.auth.mfa.challengeAndVerify({
    factorId: input.data.factor,
    code: input.data.code,
  });
  if (verified.error) return { state: "blocked" };
  const deleted = await owner.client.rpc("cv_delete_archived_draft", {
    p_id: input.data.id,
    p_expected: input.data.expected,
    p_confirmation: input.data.confirmation,
  });
  if (deleted.error || !deleted.data)
    return { state: deleted.error?.code === "40001" ? "conflict" : "blocked" };
  const root = `/${locale}/owner/admin/cv`;
  revalidatePath(root);
  redirect(root);
}

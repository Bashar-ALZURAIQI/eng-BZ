"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ownerMutation } from "../owner/authorization";
import type { Locale } from "../locales";
import { inquiryCategories } from "../integrations/contact";
import type { AdminResult } from "./actions";

export async function manageInquiry(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const input = z
    .object({
      id: z.uuid(),
      action: z.enum(["read", "unread", "archive", "restore", "categorize"]),
      category: z.enum(inquiryCategories).optional(),
    })
    .safeParse({
      id: form.get("id"),
      action: form.get("action"),
      category: form.get("category") || undefined,
    });
  if (!input.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const { id, action, category } = input.data;
  const result = await owner.client.rpc("contact_manage", {
    p_id: id,
    p_action: action,
    ...(category ? { p_category: category } : {}),
  });
  if (result.error || result.data !== true) return { state: "conflict" };
  revalidatePath(`/${locale}/owner/admin/contact`);
  return { state: "saved" };
}

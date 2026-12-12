"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cardConfig, cardFields } from "../content/business-card";
import type { Locale } from "../locales";
import { ownerMutation } from "../owner/authorization";
import type { AdminResult } from "./actions";

export async function saveBusinessCard(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const input = z
    .object({
      action: z.enum(["save", "publish", "withdraw"]),
      expected: z.uuid().optional(),
      id: z.uuid().optional(),
      profile: z.uuid().optional(),
    })
    .safeParse({
      action: form.get("operation"),
      expected: form.get("expected") || undefined,
      id: form.get("id") || undefined,
      profile: form.get("profile") || undefined,
    });
  if (!input.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const { action, expected, id, profile } = input.data;
  const positions = cardFields
    .filter((field) => form.has(`show-${field}`))
    .map((field) => ({ field, position: Number(form.get(`order-${field}`)) }));
  if (
    action === "save" &&
    positions.some(
      ({ position }) =>
        !Number.isInteger(position) || position < 1 || position > 7,
    )
  )
    return { state: "invalid" };
  const config = cardConfig.safeParse({
    variant: form.get("variant"),
    order: positions
      .sort((a, b) => a.position - b.position)
      .map(({ field }) => field),
    translations: Object.fromEntries(
      ["en", "ar", "tr"].map((lang) => [
        lang,
        Object.fromEntries(
          ["title", "organization", "bio"].map((field) => [
            field,
            String(form.get(`${lang}-${field}`) ?? "").trim(),
          ]),
        ),
      ]),
    ),
    email: form.has("show-email"),
    phone: form.has("show-phone") ? form.get("phone") || null : null,
    links: form.has("show-links"),
    portfolio: form.has("show-portfolio"),
    portrait: form.has("portrait"),
  });
  if (
    (action === "save" && (!config.success || !profile)) ||
    (action === "publish" && !id)
  )
    return { state: "invalid" };
  const result = await owner.client.rpc("business_card_change", {
    p_action: action,
    ...(id ? { p_id: id } : {}),
    ...(expected ? { p_expected: expected } : {}),
    ...(profile ? { p_profile: profile } : {}),
    ...(action === "save" && config.success ? { p_config: config.data } : {}),
  });
  if (result.error)
    return { state: result.error.code === "40001" ? "conflict" : "invalid" };
  revalidatePath(`/${locale}/owner/admin/card`);
  if (action === "save" && result.data)
    redirect(`/${locale}/owner/admin/card?preview=${result.data}`);
  redirect(`/${locale}/owner/admin/card`);
}

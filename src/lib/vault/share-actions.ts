"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AdminResult } from "../admin/actions";
import type { Locale } from "../locales";
import { ownerMutation } from "../owner/authorization";
import { readOwnerEnvironment } from "../owner/environment";

type ShareResult = AdminResult & { url?: string };

export async function createVaultShare(
  locale: Locale,
  id: string,
  _previous: ShareResult,
  form: FormData,
): Promise<ShareResult> {
  const input = z
    .object({
      id: z.uuid(),
      hours: z.coerce.number().int().min(1).max(720),
      limit: z.coerce.number().int().min(1).max(10000).optional(),
      access: z.enum(["view", "download"]),
      recipient: z.uuid().optional(),
    })
    .safeParse({
      id,
      hours: form.get("hours"),
      limit: form.get("limit") || undefined,
      access: form.get("access"),
      recipient: form.get("recipient") || undefined,
    });
  if (!input.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  const environment = readOwnerEnvironment();
  if (!owner || !environment) return { state: "blocked" };
  const token = randomBytes(32).toString("base64url");
  const { error } = await owner.client.rpc("admin_create_share", {
    p_asset: input.data.id,
    p_hash: createHash("sha256").update(token).digest("hex"),
    p_expires: new Date(Date.now() + input.data.hours * 3600000).toISOString(),
    ...(input.data.limit ? { p_max: input.data.limit } : {}),
    p_access: input.data.access,
    ...(input.data.recipient ? { p_recipient: input.data.recipient } : {}),
  });
  if (error) return { state: error.code === "22023" ? "invalid" : "blocked" };
  revalidatePath(`/${locale}/owner/admin/vault/${id}`);
  revalidatePath(`/${locale}/owner/admin/cv`);
  return {
    state: "saved",
    url: new URL(`/${locale}/shared#${token}`, environment.origin).href,
  };
}

export async function revokeVaultShare(
  locale: Locale,
  assetId: string,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const link = z.uuid().safeParse(form.get("id"));
  if (!link.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const { error } = await owner.client.rpc("admin_revoke_share", {
    p_link: link.data,
  });
  if (error) return { state: "blocked" };
  revalidatePath(`/${locale}/owner/admin/vault/${assetId}`);
  revalidatePath(`/${locale}/owner/admin/cv`);
  return { state: "saved" };
}

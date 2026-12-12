"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AdminResult } from "../admin/actions";
import type { Locale } from "../locales";
import { ownerMutation } from "../owner/authorization";

const stagedAsset = z.object({
  state: z.literal("deletion_pending"),
  bucket: z.enum([
    "eng-bz-originals",
    "eng-bz-portraits",
    "eng-bz-public-media",
    "eng-bz-shared-documents",
    "eng-bz-private-exports",
  ]),
  path: z.string().min(1).max(512),
});
const confirmation = z.object({
  confirmation: z.literal("DELETE"),
  factorId: z.uuid(),
  code: z.string().regex(/^\d{6}$/),
});

function readConfirmation(form: FormData) {
  return confirmation.safeParse({
    confirmation: form.get("confirmation"),
    factorId: form.get("factor"),
    code: form.get("code"),
  });
}

export async function changeVaultLifecycle(
  locale: Locale,
  id: string,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const input = z
    .object({
      id: z.uuid(),
      action: z.enum(["archive", "restore", "delete"]),
      expected: z.iso.datetime({ offset: true }),
    })
    .safeParse({
      id,
      action: form.get("action"),
      expected: form.get("expected"),
    });
  if (!input.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const common = { p_id: input.data.id, p_expected: input.data.expected };
  const vault = `/${locale}/owner/admin/vault`;

  if (input.data.action !== "delete") {
    const changed = await owner.client.rpc("admin_vault_lifecycle", {
      ...common,
      p_action: input.data.action,
    });
    if (changed.error)
      return { state: changed.error.code === "40001" ? "conflict" : "blocked" };
    revalidatePath(vault);
    revalidatePath(`${vault}/${id}`);
    return { state: "saved" };
  }

  const reauth = readConfirmation(form);
  if (!reauth.success) return { state: "invalid" };
  const verified = await owner.client.auth.mfa.challengeAndVerify({
    factorId: reauth.data.factorId,
    code: reauth.data.code,
  });
  if (verified.error) return { state: "blocked" };

  const staged = await owner.client.rpc("admin_vault_lifecycle", {
    ...common,
    p_action: "stage_delete",
    p_confirmation: reauth.data.confirmation,
  });
  const asset = stagedAsset.safeParse(staged.data);
  if (staged.error || !asset.success)
    return { state: staged.error?.code === "40001" ? "conflict" : "blocked" };
  revalidatePath(`${vault}/${id}`);
  const removed = await owner.client.storage
    .from(asset.data.bucket)
    .remove([asset.data.path]);
  if (removed.error) return { state: "unavailable" };
  const finalized = await owner.client.rpc("admin_vault_lifecycle", {
    ...common,
    p_action: "finish_delete",
    p_confirmation: reauth.data.confirmation,
  });
  if (finalized.error) return { state: "unavailable" };
  revalidatePath(vault);
  redirect(vault);
}

export async function deleteVaultOrphan(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const id = z.uuid().safeParse(form.get("id"));
  const reauth = readConfirmation(form);
  if (!id.success || !reauth.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const checked = await owner.client.auth.mfa.challengeAndVerify({
    factorId: reauth.data.factorId,
    code: reauth.data.code,
  });
  if (checked.error) return { state: "blocked" };
  const args = { p_id: id.data, p_confirmation: reauth.data.confirmation };
  const prepared = await owner.client.rpc("admin_vault_orphan_change", {
    ...args,
    p_action: "stage",
  });
  const target = z
    .union([
      z.object({ state: z.literal("bytes_removed") }),
      stagedAsset.omit({ state: true }),
    ])
    .safeParse(prepared.data);
  if (prepared.error || !target.success) return { state: "blocked" };
  if ("bucket" in target.data) {
    const removed = await owner.client.storage
      .from(target.data.bucket)
      .remove([target.data.path]);
    if (removed.error) return { state: "unavailable" };
  }
  const finalized = await owner.client.rpc("admin_vault_orphan_change", {
    ...args,
    p_action: "finish",
  });
  if (finalized.error) return { state: "unavailable" };
  revalidatePath(`/${locale}/owner/admin/vault`);
  return { state: "saved" };
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AdminResult } from "../admin/actions";
import type { Locale } from "../locales";
import { ownerMutation } from "../owner/authorization";
import { persistVaultDerivative } from "./derivatives";

const uuid = z.uuid();
const timestamp = z.iso.datetime({ offset: true });
const filename = z.string().trim().min(1).max(255);

function failure(code?: string): AdminResult {
  if (code === "40001" || code === "23505") return { state: "conflict" };
  if (code === "42501" || code === "55000") return { state: "blocked" };
  if (code?.startsWith("22") || code === "P0001") return { state: "invalid" };
  return { state: "unavailable" };
}

function refresh(locale: Locale, id: string) {
  revalidatePath(`/${locale}/owner/admin/vault`);
  revalidatePath(`/${locale}/owner/admin/vault/${id}`);
}

export async function generateVaultDerivative(
  locale: Locale,
  _previous: AdminResult,
  formData: FormData,
): Promise<AdminResult> {
  const id = uuid.safeParse(formData.get("id"));
  if (!id.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const state = await persistVaultDerivative(owner.client, id.data);
  if (state === "saved") refresh(locale, id.data);
  return { state };
}

export async function renameVaultAsset(
  locale: Locale,
  _previous: AdminResult,
  formData: FormData,
): Promise<AdminResult> {
  const id = uuid.safeParse(formData.get("id"));
  const name = filename.safeParse(formData.get("filename"));
  const expected = timestamp.safeParse(formData.get("expected"));
  if (!id.success || !name.success || !expected.success)
    return { state: "invalid" };

  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const result = await owner.client.rpc("admin_vault_rename", {
    p_id: id.data,
    p_filename: name.data,
    p_expected_updated_at: expected.data,
  });
  if (result.error) return failure(result.error.code);
  refresh(locale, id.data);
  return { state: "saved" };
}

export async function reviewVaultAsset(
  locale: Locale,
  _previous: AdminResult,
  formData: FormData,
): Promise<AdminResult> {
  const id = uuid.safeParse(formData.get("id"));
  const expected = timestamp.safeParse(formData.get("expected"));
  const decision = z
    .enum(["approve", "reject"])
    .safeParse(formData.get("decision"));
  if (!id.success || !expected.success || !decision.success)
    return { state: "invalid" };

  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const result = await owner.client.rpc("admin_vault_review", {
    p_id: id.data,
    p_decision: decision.data,
    p_expected_updated_at: expected.data,
  });
  if (result.error) return failure(result.error.code);
  refresh(locale, id.data);
  return { state: "saved" };
}

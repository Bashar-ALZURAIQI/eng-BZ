"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Locale } from "../locales";
import { ownerMutation } from "../owner/authorization";
import { audienceKinds } from "../content/portfolio";
import type { AdminResult } from "./actions";

export async function publishPortfolio(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const input = z
    .object({
      audience: z.enum(["professional", "academic"]),
      revision: z.uuid().optional(),
      records: z.array(z.uuid()).max(80),
      featured: z.array(z.uuid()).max(80),
      cv: z.uuid().optional(),
    })
    .safeParse({
      audience: form.get("audience"),
      revision: form.get("revision") || undefined,
      records: form.getAll("record"),
      featured: form.getAll("featured"),
      cv: form.get("cv") || undefined,
    });
  if (!input.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const { audience, revision, records, featured, cv } = input.data;
  const eligible = await owner.client.rpc("portfolio_audience_state", {
    p_audience: audience,
    p_locale: locale,
  });
  const catalog = z
    .object({
      choices: z.array(z.object({ item_id: z.uuid(), kind: z.string() })),
    })
    .safeParse(eligible.data);
  const allowed: readonly string[] = ["profile", ...audienceKinds[audience]];
  if (
    !catalog.success ||
    records.some(
      (id) =>
        !catalog.data.choices.some(
          (item) => item.item_id === id && allowed.includes(item.kind),
        ),
    )
  )
    return { state: "invalid" };
  const order = (id: string) => Number(form.get(`order-${id}`));
  if (
    records.some(
      (id) => !Number.isInteger(order(id)) || order(id) < 1 || order(id) > 200,
    )
  )
    return { state: "invalid" };
  const draft = form.get("mode") === "draft";
  const result = await owner.client.rpc(
    draft ? "portfolio_prepare" : "portfolio_publish",
    {
      p_audience: audience,
      p_records: [...records].sort((left, right) => order(left) - order(right)),
      p_featured: featured.filter((id) => records.includes(id)),
      ...(revision ? { p_expected: revision } : {}),
      ...(cv ? { p_cv_attachment: cv, p_cv_access: "public_download" } : {}),
    },
  );
  if (result.error)
    return {
      state:
        result.error.code === "40001"
          ? "conflict"
          : result.error.code === "22023"
            ? "invalid"
            : "blocked",
    };
  revalidatePath(`/${locale}/owner/admin/portfolio`);
  if (draft && z.uuid().safeParse(result.data).success)
    redirect(
      `/${locale}/owner/admin/portfolio/preview?audience=${audience}&revision=${result.data}`,
    );
  redirect(`/${locale}/owner/admin/portfolio?published=${audience}`);
}

export async function activatePortfolio(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const input = z
    .object({
      audience: z.enum(["professional", "academic"]),
      selection: z.uuid(),
      revision: z.uuid().optional(),
    })
    .safeParse({
      audience: form.get("audience"),
      selection: form.get("selection"),
      revision: form.get("revision") || undefined,
    });
  if (!input.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const { audience, selection, revision } = input.data;
  const result = await owner.client.rpc("portfolio_activate", {
    p_audience: audience,
    p_revision: selection,
    ...(revision ? { p_expected: revision } : {}),
  });
  if (result.error)
    return {
      state:
        result.error.code === "40001"
          ? "conflict"
          : result.error.code === "22023"
            ? "invalid"
            : "blocked",
    };
  revalidatePath(`/${locale}/owner/admin/portfolio`);
  redirect(`/${locale}/owner/admin/portfolio?published=${audience}`);
}

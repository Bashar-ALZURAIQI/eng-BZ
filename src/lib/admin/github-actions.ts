"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Locale } from "../locales";
import { ownerMutation } from "../owner/authorization";
import { attestGitHubFetch } from "../integrations/github-sync";
import type { AdminResult } from "./actions";

export async function decideGitHubImport(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const input = z
    .object({
      stage: z.uuid(),
      decision: z.enum(["approved", "rejected"]),
      project: z.uuid().optional(),
    })
    .safeParse({
      stage: form.get("stage"),
      decision: form.get("decision"),
      project: form.get("project") || undefined,
    });
  if (!input.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const { stage, decision, project } = input.data;
  const result = await owner.client.rpc("github_decide", {
    p_stage: stage,
    p_decision: decision,
    ...(project ? { p_project: project } : {}),
  });
  if (result.error)
    return { state: result.error.code === "40001" ? "conflict" : "invalid" };
  revalidatePath(`/${locale}/owner/admin/github`);
  return { state: "saved" };
}

export async function importGitHubRepository(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const name = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.-]{1,100}$/)
    .safeParse(form.get("repository"));
  if (!name.success || name.data === "." || name.data === "..")
    return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const key = process.env.ENG_BZ_GITHUB_EVIDENCE_KEY;
  if (!key || !/^[a-f0-9]{64}$/.test(key)) return { state: "unavailable" };
  const start = await owner.client.rpc("github_begin", { p_name: name.data });
  const lease = z.object({ attempt: z.uuid() }).safeParse(start.data);
  if (start.error || !lease.success)
    return {
      state: start.error?.code === "54000" ? "conflict" : "unavailable",
    };
  const outcome = await attestGitHubFetch(
    { name: name.data, attempt: lease.data.attempt },
    key,
    false,
  );
  const stored = await owner.client.rpc("github_attested_finish", outcome);
  revalidatePath(`/${locale}/owner/admin/github`);
  return {
    state:
      outcome.p_state !== "fetched" || stored.error ? "unavailable" : "saved",
  };
}

export async function createGitHubProject(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const input = z
    .object({
      name: z.string().regex(/^[a-z0-9_.-]{1,100}$/),
      stage: z.uuid(),
      project: z.uuid(),
      slug: z
        .string()
        .trim()
        .max(100)
        .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const { name, stage, project, slug } = input.data;
  const result = await owner.client.rpc("github_project_draft", {
    p_name: name,
    p_stage: stage,
    p_project: project,
    p_slug: slug,
  });
  if (result.error || !result.data) return { state: "conflict" };
  revalidatePath(`/${locale}/owner/admin/github`);
  redirect(`/${locale}/owner/admin/content/${result.data}`);
}

export async function configureGitHub(
  locale: Locale,
  _previous: AdminResult,
  form: FormData,
): Promise<AdminResult> {
  const input = z
    .object({
      name: z.string().regex(/^[a-z0-9_.-]{1,100}$/),
      hours: z.coerce.number().int().min(1).max(168).optional(),
    })
    .safeParse({
      name: form.get("name"),
      hours: form.get("hours") || undefined,
    });
  if (!input.success) return { state: "invalid" };
  const owner = await ownerMutation("aal2");
  if (!owner) return { state: "blocked" };
  const { name, hours } = input.data;
  const result = await owner.client.rpc("github_configure", {
    p_name: name,
    p_featured: form.has("featured"),
    ...(hours === undefined ? {} : { p_hours: hours }),
  });
  if (result.error || !result.data) return { state: "invalid" };
  revalidatePath(`/${locale}/owner/admin/github`);
  return { state: "saved" };
}

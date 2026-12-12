"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Locale } from "../locales";
import { ownerMutation } from "../owner/authorization";
import { githubAdapter, GitHubImportError } from "../integrations/github";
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
  const start = await owner.client.rpc("github_begin", { p_name: name.data });
  const lease = z
    .object({ attempt: z.uuid(), etag: z.string().nullable() })
    .safeParse(start.data);
  if (start.error || !lease.success)
    return {
      state: start.error?.code === "54000" ? "conflict" : "unavailable",
    };
  const job = { p_name: name.data, p_attempt: lease.data.attempt };
  let failed = false;
  let stored;
  try {
    const found = await githubAdapter().inspect(
      name.data,
      lease.data.etag ?? undefined,
    );
    stored = await owner.client.rpc("github_finish", {
      ...job,
      p_state: found.status,
      ...(found.status === "fetched"
        ? {
            p_payload: found.evidence,
            ...(found.etag ? { p_etag: found.etag } : {}),
          }
        : {}),
    });
  } catch (error) {
    failed = true;
    const upstream =
      error instanceof GitHubImportError
        ? error
        : new GitHubImportError("unavailable");
    stored = await owner.client.rpc("github_finish", {
      ...job,
      p_state: upstream.reason === "invalid" ? "unavailable" : upstream.reason,
      ...(upstream.retryAfter ? { p_retry: upstream.retryAfter } : {}),
    });
  }
  revalidatePath(`/${locale}/owner/admin/github`);
  return { state: failed || stored.error ? "unavailable" : "saved" };
}

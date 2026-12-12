import { createHmac, timingSafeEqual } from "node:crypto";
import { githubAdapter, GitHubImportError } from "./github.ts";

export function githubProof(key: string, message: string) {
  return createHmac("sha256", Buffer.from(key, "hex"))
    .update(message)
    .digest("hex");
}

export function schedulerAuthorized(
  header: string | null,
  token: string | undefined,
) {
  if (
    !token ||
    !/^[a-f0-9]{64}$/.test(token) ||
    !header ||
    !/^Bearer [a-f0-9]{64}$/.test(header)
  )
    return false;
  return timingSafeEqual(
    Buffer.from(header.slice(7), "hex"),
    Buffer.from(token, "hex"),
  );
}

export async function attestGitHubFetch(
  job: { name: string; attempt: string },
  key: string,
  scheduled: boolean,
  adapter = githubAdapter(),
) {
  let state: "fetched" | "unavailable" | "ineligible" | "rate_limited";
  let evidence: string | undefined;
  let retry: number | undefined;
  try {
    const found = await adapter.inspect(job.name);
    state = found.status;
    evidence = JSON.stringify(found.evidence);
  } catch (error) {
    const upstream =
      error instanceof GitHubImportError
        ? error
        : new GitHubImportError("unavailable");
    state = upstream.reason === "invalid" ? "unavailable" : upstream.reason;
    retry = upstream.retryAfter;
  }
  const domain = scheduled ? "github.schedule.finish.v1" : "github.finish.v1";
  return {
    p_name: job.name,
    p_attempt: job.attempt,
    p_state: state,
    p_scheduled: scheduled,
    p_proof: githubProof(
      key,
      [domain, job.name, job.attempt, state, retry ?? 0, evidence ?? ""].join(
        "\n",
      ),
    ),
    ...(evidence === undefined ? {} : { p_evidence: evidence }),
    ...(retry === undefined ? {} : { p_retry: retry }),
  };
}

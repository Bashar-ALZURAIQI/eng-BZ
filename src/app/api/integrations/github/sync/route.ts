import { z } from "zod";
import {
  attestGitHubFetch,
  githubProof,
  schedulerAuthorized,
} from "../../../../../lib/integrations/github-sync";
import { createPublicSupabaseClient } from "../../../../../lib/supabase/server";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  if (
    !schedulerAuthorized(
      request.headers.get("authorization"),
      process.env.ENG_BZ_GITHUB_SCHEDULER_TOKEN,
    )
  )
    return new Response(null, { status: 403, headers });
  const key = process.env.ENG_BZ_GITHUB_EVIDENCE_KEY;
  if (!key || !/^[a-f0-9]{64}$/.test(key))
    return new Response(null, { status: 503, headers });

  const client = createPublicSupabaseClient();
  const issued = Math.floor(Date.now() / 1000);
  const claimed = await client.rpc("github_scheduled_begin", {
    p_issued: issued,
    p_proof: githubProof(key, `github.schedule.begin.v1:${issued}`),
  });
  const jobs = z
    .array(z.object({ name: z.string(), attempt: z.uuid() }))
    .max(3)
    .safeParse(claimed.data);
  if (claimed.error || !jobs.success)
    return new Response(null, { status: 503, headers });
  const results = await Promise.all(
    jobs.data.map(async (job) => {
      const outcome = await attestGitHubFetch(job, key, true);
      const stored = await client.rpc("github_attested_finish", outcome);
      return !stored.error;
    }),
  );
  if (results.includes(false))
    return new Response(null, { status: 503, headers });
  return Response.json({ processed: results.length }, { headers });
}

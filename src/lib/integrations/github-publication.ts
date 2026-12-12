import "server-only";

import { z } from "zod";
import type { Locale } from "../locales";
import { createPublicSupabaseClient } from "../supabase/server";
import { githubOwner } from "./github";

const projection = z.array(
  z.object({
    project: z.uuid(),
    name: z.string().regex(/^[a-zA-Z0-9_.-]{1,100}$/),
    url: z.string(),
    featured: z.boolean(),
  }),
);

export async function loadGitHubEvidence(locale: Locale, projects: string[]) {
  if (projects.length === 0) return [];
  const response = await createPublicSupabaseClient().rpc(
    "github_public_evidence",
    {
      p_locale: locale,
      p_projects: projects.slice(0, 50),
    },
  );
  return (projection.safeParse(response.data).data ?? []).filter(
    ({ name, url }) => url === `https://github.com/${githubOwner}/${name}`,
  );
}

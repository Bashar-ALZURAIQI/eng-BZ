import { z } from "zod";

export const githubOwner = "Bashar-ALZURAIQI";
const api = "https://api.github.com";
const repositoryName = /^[a-z0-9_.-]{1,100}$/i;
const responseLimit = 384 * 1024;

export class GitHubImportError extends Error {
  readonly reason: "invalid" | "ineligible" | "rate_limited" | "unavailable";
  readonly retryAfter?: number;

  constructor(reason: GitHubImportError["reason"], retryAfter?: number) {
    super(reason);
    this.reason = reason;
    this.retryAfter = retryAfter;
  }
}

const repository = z.object({
  id: z.number().int().positive().safe(),
  name: z.string().regex(repositoryName),
  owner: z.object({ login: z.string(), type: z.literal("User") }),
  private: z.literal(false),
  visibility: z.literal("public"),
  description: z.string().max(1000).nullable(),
  language: z.string().max(100).nullable(),
  topics: z.array(z.string().max(100)).max(20),
  default_branch: z.string().min(1).max(255),
  archived: z.boolean(),
  disabled: z.boolean(),
  fork: z.boolean(),
  updated_at: z.iso.datetime(),
  pushed_at: z.iso.datetime().nullable(),
});

const readme = z.object({
  encoding: z.literal("base64"),
  size: z
    .number()
    .int()
    .min(0)
    .max(128 * 1024),
  content: z.string().max(200_000),
});

const releases = z
  .array(
    z.object({
      id: z.number().int().positive().safe(),
      tag_name: z.string().min(1).max(255),
      name: z.string().max(255).nullable(),
      prerelease: z.boolean(),
      draft: z.boolean(),
      published_at: z.iso.datetime().nullable(),
    }),
  )
  .max(8);

async function cappedJson(response: Response) {
  if (
    !response.body ||
    Number(response.headers.get("content-length")) > responseLimit
  )
    throw new GitHubImportError("unavailable");
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw new GitHubImportError("unavailable");
  const chunks: Uint8Array[] = [];
  const reader = response.body.getReader();
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > responseLimit) {
        await reader.cancel();
        throw new GitHubImportError("unavailable");
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new GitHubImportError("unavailable");
  } finally {
    reader.releaseLock();
  }
}

export function githubAdapter(fetcher: typeof fetch = fetch) {
  async function request(path: string, etag?: string) {
    const headers = new Headers({
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "eng-bz-public-repository-review",
    });
    if (etag && /^W\/"[^"\r\n]{1,160}"$|^"[^"\r\n]{1,160}"$/.test(etag))
      headers.set("If-None-Match", etag);
    let response;
    try {
      response = await fetcher(api + path, {
        headers,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(7000),
      });
    } catch {
      throw new GitHubImportError("unavailable");
    }
    const retry = response.headers.get("retry-after");
    if (
      response.status === 429 ||
      (response.status === 403 &&
        (response.headers.get("x-ratelimit-remaining") === "0" ||
          retry !== null))
    ) {
      const seconds = Number(retry);
      throw new GitHubImportError(
        "rate_limited",
        seconds > 0 ? Math.min(seconds, 3600) : undefined,
      );
    }
    if (response.status === 404 || response.status === 304) return response;
    if (!response.ok || response.redirected)
      throw new GitHubImportError("unavailable");
    return response;
  }

  return {
    async inspect(name: string, etag?: string) {
      if (!repositoryName.test(name) || name === "." || name === "..")
        throw new GitHubImportError("invalid");
      const root = `/repos/${githubOwner}/${encodeURIComponent(name)}`;
      const response = await request(root, etag);
      if (response.status === 304) return { status: "unchanged" } as const;
      if (response.status === 404) throw new GitHubImportError("ineligible");
      const parsed = repository.safeParse(await cappedJson(response));
      if (
        !parsed.success ||
        parsed.data.disabled ||
        parsed.data.owner.login.toLowerCase() !== githubOwner.toLowerCase() ||
        parsed.data.name.toLowerCase() !== name.toLowerCase()
      )
        throw new GitHubImportError("ineligible");
      const repo = parsed.data;
      const [readmeResponse, releaseResponse] = await Promise.all([
        request(root + "/readme"),
        request(root + "/releases?per_page=8"),
      ]);
      const doc =
        readmeResponse.status === 404
          ? null
          : readme.safeParse(await cappedJson(readmeResponse)).data;
      const tags =
        releaseResponse.status === 404
          ? []
          : releases.safeParse(await cappedJson(releaseResponse)).data;
      if (doc === undefined || tags === undefined)
        throw new GitHubImportError("unavailable");
      const bytes = doc ? Buffer.from(doc.content, "base64") : null;
      if (bytes && bytes.length !== doc?.size)
        throw new GitHubImportError("unavailable");
      const url = `https://github.com/${githubOwner}/${repo.name}`;
      return {
        status: "fetched",
        etag: response.headers.get("etag"),
        evidence: {
          id: repo.id,
          name: repo.name,
          url,
          description: repo.description,
          language: repo.language,
          topics: repo.topics,
          defaultBranch: repo.default_branch,
          archived: repo.archived,
          fork: repo.fork,
          updatedAt: repo.updated_at,
          pushedAt: repo.pushed_at,
          readme: bytes?.toString("utf8").slice(0, 24_000) ?? null,
          releases: tags
            .filter((release) => !release.draft)
            .map(({ id, tag_name, name, prerelease, published_at }) => ({
              id,
              tag: tag_name,
              name,
              prerelease,
              publishedAt: published_at,
            })),
        },
      } as const;
    },
  };
}

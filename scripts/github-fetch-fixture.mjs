// Imported by the isolated Node test process only.
const nativeFetch = globalThis.fetch;
globalThis.fetch = (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.origin !== "https://api.github.com")
    return nativeFetch(input, options);
  const repositories = {
    "synthetic-b3-hub": 924634,
    "synthetic-b3-hub-link": 924635,
    "synthetic-b3-hub-reject": 924636,
  };
  const name = url.pathname.split("/")[3];
  if (!Object.hasOwn(repositories, name))
    return Promise.resolve(new Response(null, { status: 404 }));
  const root = "/repos/Bashar-ALZURAIQI/" + name;
  if (url.pathname === root + "/readme") {
    const readme = Buffer.from(
      "# Synthetic README\n\n- **Evidence**\n\n<script>throw new Error('fixture')</script>",
    );
    return Promise.resolve(
      Response.json({
        encoding: "base64",
        content: readme.toString("base64"),
        size: readme.length,
      }),
    );
  }
  if (url.pathname === root + "/releases")
    return Promise.resolve(
      Response.json([
        {
          id: 42,
          tag_name: "v1.0.0",
          name: "Synthetic release",
          draft: false,
          prerelease: false,
          published_at: "2026-12-12T00:00:00Z",
        },
      ]),
    );
  if (url.pathname !== root)
    return Promise.resolve(new Response(null, { status: 404 }));
  return Promise.resolve(
    Response.json({
      id: repositories[name],
      name,
      owner: { login: "Bashar-ALZURAIQI", type: "User" },
      private: false,
      visibility: "public",
      description: "Controlled repository evidence",
      language: "TypeScript",
      topics: ["synthetic"],
      default_branch: "main",
      archived: false,
      disabled: false,
      fork: false,
      updated_at: "2026-12-12T00:00:00Z",
      pushed_at: null,
    }),
  );
};

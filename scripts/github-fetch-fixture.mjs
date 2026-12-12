// Imported by the isolated Node test process only.
const nativeFetch = globalThis.fetch;
globalThis.fetch = (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.origin !== "https://api.github.com")
    return nativeFetch(input, options);
  const root = "/repos/Bashar-ALZURAIQI/synthetic-phase10";
  if (url.pathname === root + "/readme")
    return Promise.resolve(
      Response.json({ encoding: "base64", content: "VGVzdA==", size: 4 }),
    );
  if (url.pathname === root + "/releases")
    return Promise.resolve(Response.json([]));
  if (url.pathname !== root)
    return Promise.resolve(new Response(null, { status: 404 }));
  return Promise.resolve(
    Response.json({
      id: 824634,
      name: "synthetic-phase10",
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

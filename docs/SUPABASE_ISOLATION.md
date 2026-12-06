# Supabase isolation

Phase 00 uses static data and synthetic tests. There is no Supabase connection, credential, link or remote resource operation.

For Phase 04, ask the owner to authenticate through the personal GitHub-linked Supabase account. Verify the GitHub identity, account, organization, intended new project name `eng-bz-platform`, and actual Project Reference ID with the owner. An email or similar project name is insufficient. Use read-only identity verification first and scope tools to the approved project. Keep environment references in protected local configuration. Verify the expected reference before every remote migration or destructive operation.

The Nation's Youth Union / Ümmet Gençleri account, databases, Auth, Storage, keys and records are excluded from eng.BZ work. Stop remote operations when identity, reference or scope is unclear and continue locally. Separate development, test and production. Obtain owner approval for any paid service.

Recheck the [Supabase changelog](https://supabase.com/changelog) and official guidance for [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [Storage access](https://supabase.com/docs/guides/storage/security/access-control) before writing version-specific code. Owner authorization uses trusted server identity and never editable user metadata. Private buckets and explicit database grants and RLS policies are defense in depth.

## Phase 04 status

No remote Supabase operation has been performed. The Phase 04 schema, local RLS/storage tests, generated types and server-only adapter were verified only against PGlite and the local Next.js build.

- The owner must still verify the personal GitHub-linked account, organization, dedicated `eng-bz-platform` project and actual project reference before any remote link, migration, seed or storage upload.
- Do not assume the current CLI, MCP session or browser session belongs to the approved account. Confirm identity read-only first.
- Keep `SUPABASE_URL` and `SUPABASE_ANON_KEY` in an ignored local environment file. The adapter refuses secret/service-role keys and never falls back to synthetic credentials.
- Apply migrations in filename order only after the gate passes. Verify the target reference before each destructive or remote operation.
- Repeat the negative access, signed-URL, share-expiry and storage-object tests against the real project. Local PGlite results do not prove production Data API behavior.
- Stop and continue locally if identity, organization, project reference or scope is unclear. The Nation's Youth Union account and all its resources remain excluded.

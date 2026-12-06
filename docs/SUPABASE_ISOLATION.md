# Supabase isolation

Phase 00 uses static data and synthetic tests. There is no Supabase connection, credential, link or remote resource operation.

For Phase 04, ask the owner to authenticate through the personal GitHub-linked Supabase account. Verify the GitHub identity, account, organization, intended new project name `eng-bz-platform`, and actual Project Reference ID with the owner. An email or similar project name is insufficient. Use read-only identity verification first and scope tools to the approved project. Keep environment references in protected local configuration. Verify the expected reference before every remote migration or destructive operation.

The Nation's Youth Union / Ümmet Gençleri account, databases, Auth, Storage, keys and records are excluded from eng.BZ work. Stop remote operations when identity, reference or scope is unclear and continue locally. Separate development, test and production. Obtain owner approval for any paid service.

Recheck the [Supabase changelog](https://supabase.com/changelog) and official guidance for [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [Storage access](https://supabase.com/docs/guides/storage/security/access-control) before writing version-specific code. Owner authorization uses trusted server identity and never editable user metadata. Private buckets and explicit database grants and RLS policies are defense in depth.

## Phase 04 status

No remote Supabase operation has been performed. The Phase 04 schema, local RLS/storage tests, generated types and server-only adapter were verified only against PGlite and the local Next.js build.

- The owner must still verify the personal GitHub-linked account, organization, dedicated `eng-bz-platform` project and actual project reference before any remote link, migration, seed or storage upload.
- Do not assume the current CLI, MCP session or browser session belongs to the approved account. Confirm identity read-only first.
- Keep `SUPABASE_URL`, `SUPABASE_PROJECT_REF` and `SUPABASE_ANON_KEY` in ignored server configuration. Selecting `ENG_BZ_CONTENT_PROVIDER=supabase` is an explicit choice. The hosted HTTPS origin must match the verified reference and the server reader accepts only publishable or legacy anonymous keys.
- Apply migrations in filename order only after the gate passes. Verify the target reference before each destructive or remote operation.
- Repeat the negative access, signed-URL, share-expiry and storage-object tests against the real project. Local PGlite results do not prove production Data API behavior.
- Stop and continue locally if identity, organization, project reference or scope is unclear. The Nation's Youth Union account and all its resources remain excluded.

## Full-stack verification handoff

The pinned CLI `3.5.0` ran from npm on Node.js 24. The Windows host had neither a Docker-compatible engine nor an installed WSL distribution or native PostgreSQL tools. The CLI's native runtime is available on supported Linux and Apple silicon macOS hosts. Windows needs an approved Docker-compatible engine, such as Docker Desktop configured to run Linux containers. Enabling virtualization or installing WSL 2 and Docker Desktop requires the owner's approval. [Supabase runtime requirements](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes).

1. Use an isolated checkout for a full local stack. Initialize it with the pinned CLI and keep it unlinked. Start the approved local runtime, apply the repository migrations and check their order with the CLI. Bind test access to loopback and use generated local credentials and fictional records only. [Supabase migration workflow](https://supabase.com/docs/guides/local-development/database-migrations).
2. Confirm the owner’s personal GitHub-linked identity, exact organization name or slug, dedicated project name, region, Free plan, provisioning scope and actual project reference. If there is no reference yet, obtain authorization for free provisioning under the confirmed account and organization, then verify the new reference separately before linking or applying SQL. The owner signs in through Supabase and keeps credentials out of chat and Git.
3. After the gate passes, scope read-only inspection to the verified reference. Confirm intended Data API exposure of `public` only, Storage compatibility with operation-aware RLS, managed schema state and migration history. Stop on unexpected existing schema or migration drift. Preview and apply the ordered migrations with the supported CLI procedure on that project. [Securing the Data API](https://supabase.com/docs/guides/api/securing-your-api).
4. Verify real Postgres grants and policies, Data API and Storage with an anonymous client, an unrelated signed-in test user, and a synthetic allowlisted owner. Check exact-language publication and withdrawal, negative source-table and privileged-function access, direct Storage reads, listing and signing denials, original protection, approved derivative withdrawal, and expiry and revocation of restricted sharing. Test the scoped server-side redemption path separately. Use synthetic objects only and run the Security Advisor on the verified target.
5. Record the migration IDs, grant and policy outcomes, advisor findings, and any Storage or cache limitations. Keep deployment and indexing gated. Begin Phase 05 only after Phase 04 verification and explicit owner authorization.

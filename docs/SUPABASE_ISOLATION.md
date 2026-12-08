# Supabase isolation

Phase 00 uses static data and synthetic tests. There is no Supabase connection, credential, link or remote resource operation.

For Phase 04, ask the owner to authenticate through the personal GitHub-linked Supabase account. Verify the GitHub identity, account, organization, intended new project name `eng-bz-platform`, and actual Project Reference ID with the owner. An email or similar project name is insufficient. Use read-only identity verification first and scope tools to the approved project. Keep environment references in protected local configuration. Verify the expected reference before every remote migration or destructive operation.

The Nation's Youth Union / Ümmet Gençleri account, databases, Auth, Storage, keys and records are excluded from eng.BZ work. Stop remote operations when identity, reference or scope is unclear and continue locally. Separate development, test and production. Obtain owner approval for any paid service.

Recheck the [Supabase changelog](https://supabase.com/changelog) and official guidance for [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [Storage access](https://supabase.com/docs/guides/storage/security/access-control) before writing version-specific code. Owner authorization uses trusted server identity and never editable user metadata. Private buckets and explicit database grants and RLS policies are defense in depth.

## Phase 04 status

The Phase 04 local schema, Auth, Data API, Storage and RLS verification are complete on an isolated, loopback-only stack. No remote Supabase operation has been performed, and hosted verification remains gated.

- The verified stack is Supabase CLI `3.5.0` with its experimental stack backend on the native Linux runtime, running inside an isolated container that publishes no ports. All 18 migrations applied to PostgreSQL 17.12. Every listener was `127.0.0.1`, and a second container on the same Docker bridge received `ECONNREFUSED` for the API and database ports.
- Real integration tests created synthetic Auth users and exercised the actual Data API and Storage services: anonymous and unrelated signed-in denials, owner allowlisting, EN/AR/TR atomic publication and withdrawal, appearance and SEO draft-publish-restore, private originals, approved public derivatives, blocked listing and signing, withdrawal, restricted-share expiry, revocation and redemption limits, and signed-URL lifetime.
- The Docker stack runtime is not approved for isolation: its host-side proxy binds `0.0.0.0` by design, and the legacy `supabase start` path also publishes on `0.0.0.0`. Use the native runtime on Linux or Apple silicon macOS. On Windows, run the pinned CLI inside an isolated Linux container without `-p` or `--publish`, then verify the listeners before any test.
- The owner must still verify the personal GitHub-linked account, organization, dedicated `eng-bz-platform` project and actual project reference before any remote link, migration, seed or storage upload.
- Do not assume the current CLI, MCP session or browser session belongs to the approved account. Confirm identity read-only first.
- Keep `SUPABASE_URL`, `SUPABASE_PROJECT_REF` and `SUPABASE_ANON_KEY` in ignored server configuration. Selecting `ENG_BZ_CONTENT_PROVIDER=supabase` is an explicit choice. The hosted HTTPS origin must match the verified reference and the server reader accepts only publishable or legacy anonymous keys.
- Apply migrations in filename order only after the gate passes. Verify the target reference before each destructive or remote operation.
- Repeat the negative access, signed-URL, share-expiry and storage-object tests against the real hosted project. Local results do not prove hosted CDN or cache behavior.
- Stop and continue locally if identity, organization, project reference or scope is unclear. The Nation's Youth Union account and all its resources remain excluded.

## Local stack verification

The repository commits `supabase/config.jsonc` and `supabase/supabase.lock`. The config enables the stack backend, exposes only the `public` schema, disables Realtime, Studio, Edge Runtime, analytics and the pooler, and fixes the local API and database ports at 54321 and 54322.

1. On Linux or Apple silicon macOS, run `npx supabase@3.5.0 start --runtime native` from the repository root. On Windows, run the same command inside an isolated Linux container with the repository mounted and no published ports, and keep `SUPABASE_HOME` on a persisted volume.
2. Read `npx supabase@3.5.0 status --output-format json`. Confirm `runtime` is `native`, `linked_project` is null, every endpoint is `127.0.0.1`, and all 18 migrations applied. Check the host or container listeners and fail if any `0.0.0.0` or `::` bind appears.
3. Run `npx supabase@3.5.0 status --output-format json | npm run db:integration`. The suite rejects a linked project or non-loopback URL, compares the migration history with the repository files, checks the catalog, and runs the real Auth, Data API, Storage, RLS, publication, studio and restricted-share cases with synthetic records. It uses the stack's bundled `psql` when `SUPABASE_HOME` is set, otherwise `PSQL` or `PATH`.
4. Stop the stack without destroying data. Do not run `destroy`, `stop --no-backup`, prune volumes or delete preserved data.

[Supabase runtime requirements](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes) · [Supabase migration workflow](https://supabase.com/docs/guides/local-development/database-migrations).

## Hosted verification gate

1. Confirm the owner’s personal GitHub-linked identity, exact organization name or slug, dedicated project name, region, Free plan, provisioning scope and actual project reference. If there is no reference yet, obtain authorization for free provisioning under the confirmed account and organization, then verify the new reference separately before linking or applying SQL. The owner signs in through Supabase and keeps credentials out of chat and Git.
2. After the gate passes, scope read-only inspection to the verified reference. Confirm intended Data API exposure of `public` only, Storage compatibility with operation-aware RLS, managed schema state and migration history. Stop on unexpected existing schema or migration drift. Preview and apply the ordered migrations with the supported CLI procedure on that project. [Securing the Data API](https://supabase.com/docs/guides/api/securing-your-api).
3. Verify real Postgres grants and policies, Data API and Storage with an anonymous client, an unrelated signed-in test user, and a synthetic allowlisted owner. Check exact-language publication and withdrawal, negative source-table and privileged-function access, direct Storage reads, listing and signing denials, original protection, approved derivative withdrawal, and expiry and revocation of restricted sharing. Test the scoped server-side redemption path separately. Use synthetic objects only and run the Security Advisor on the verified target.
4. Record the migration IDs, grant and policy outcomes, advisor findings, and any Storage or cache limitations. Keep deployment and indexing gated. Begin Phase 05 only after Phase 04 verification and explicit owner authorization.

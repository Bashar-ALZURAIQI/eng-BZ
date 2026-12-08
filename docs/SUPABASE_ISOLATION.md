# Supabase isolation

Phase 00 uses static data and synthetic tests. There is no Supabase connection, credential, link or remote resource operation.

For Phase 04, ask the owner to authenticate through the personal GitHub-linked Supabase account. Verify the GitHub identity, account, organization, intended new project name `eng-bz-platform`, and actual Project Reference ID with the owner. An email or similar project name is insufficient. Use read-only identity verification first and scope tools to the approved project. Keep environment references in protected local configuration. Verify the expected reference before every remote migration or destructive operation.

The Nation's Youth Union / Ümmet Gençleri account, databases, Auth, Storage, keys and records are excluded from eng.BZ work. Stop remote operations when identity, reference or scope is unclear and continue locally. Separate development, test and production. Obtain owner approval for any paid service.

Recheck the [Supabase changelog](https://supabase.com/changelog) and official guidance for [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [Storage access](https://supabase.com/docs/guides/storage/security/access-control) before writing version-specific code. Owner authorization uses trusted server identity and never editable user metadata. Private buckets and explicit database grants and RLS policies are defense in depth.

## Phase 04 status

Phase 04 local and hosted verification are complete on the isolated loopback stack and the authorized hosted project `eng-bz-platform` (`dmzpwdivmcpdujscsnow`) under organization `eng-BZ` (`amscqxuqtpzucemrgkzg`).

- The verified local stack is Supabase CLI `3.5.0` with its experimental stack backend on the native Linux runtime, running inside an isolated container that publishes no ports. Every listener was `127.0.0.1`, and a second container on the same Docker bridge received `ECONNREFUSED` for the API and database ports.
- The Docker stack runtime is not approved for isolation: its host-side proxy binds `0.0.0.0` by design, and the legacy `supabase start` path also publishes on `0.0.0.0`. Use the native runtime on Linux or Apple silicon macOS. On Windows, run the pinned CLI inside an isolated Linux container without `-p` or `--publish`, then verify the listeners before any test.
- Hosted authentication uses the isolated `SUPABASE_HOME` directory and explicit custom profile YAML path (`--profile "$env:SUPABASE_HOME\eng-bz.yaml"`). Read-only checks confirmed `Bashar-ALZURAIQI`, organization `eng-BZ` (`amscqxuqtpzucemrgkzg`), and project `eng-bz-platform` (`dmzpwdivmcpdujscsnow`, `eu-central-1`, Free plan, PostgreSQL `17.12.0.002`). The Nation's Youth Union account and all its resources remain excluded and were never accessed.
- The hosted synthetic exercise (`npm run db:hosted -- --exercise`, implemented in `scripts/db-hosted-integration.mjs`) verified all 19 applied migrations (`20261206090000`–`20261206092654` plus `20261208080000_function_search_path_hardening.sql`), 57 RLS tables, 82 validated foreign keys, 31 `security_invoker` views, 5 private buckets, anonymous/unrelated/synthetic-owner isolation, `app`/`graphql_public`/RPC denials, atomic EN/AR/TR publication and withdrawal, appearance and SEO draft-publish-restore, private originals, approved public derivatives, blocked listing/signing, withdrawal and CDN/signed-URL behavior, restricted-share expiry/revocation/redemption limits, 4-second signed URL expiry, application connectivity, and FK-ordered cleanup back to zero synthetic rows.
- Keep `SUPABASE_URL`, `SUPABASE_PROJECT_REF` and `SUPABASE_ANON_KEY` in ignored server configuration. Selecting `ENG_BZ_CONTENT_PROVIDER=supabase` is an explicit choice. The hosted HTTPS origin must match the verified reference and the server reader accepts only publishable or legacy anonymous keys.

## Local stack verification

The repository commits `supabase/config.jsonc` and `supabase/supabase.lock`. The config enables the stack backend, exposes only the `public` schema, disables Realtime, Studio, Edge Runtime, analytics and the pooler, and fixes the local API and database ports at 54321 and 54322.

The committed service lock remains unlinked for local reproducibility. Keep hosted linkage metadata in protected local state. `npm run db:hosted` independently checks the personal identity, exact hosted migration history, catalog, synthetic cleanup and advisor results without writing hosted data.

1. On Linux or Apple silicon macOS, run `npx supabase@3.5.0 start --runtime native` from the repository root. On Windows, run the same command inside an isolated Linux container with the repository mounted and no published ports, and keep `SUPABASE_HOME` on a persisted volume.
2. Read `npx supabase@3.5.0 status --output-format json`. Confirm `runtime` is `native`, `linked_project` is null, every endpoint is `127.0.0.1`, and the checked-out migrations applied. Check the host or container listeners and fail if any `0.0.0.0` or `::` bind appears.
3. Run `npx supabase@3.5.0 status --output-format json | npm run db:integration`. The suite rejects a linked project or non-loopback URL, compares the migration history with the repository files, checks the catalog, and runs the real Auth, Data API, Storage, RLS, publication, studio and restricted-share cases with synthetic records. It uses the stack's bundled `psql` when `SUPABASE_HOME` is set, otherwise `PSQL` or `PATH`.
4. Stop the stack without destroying data. Do not run `destroy`, `stop --no-backup`, prune volumes or delete preserved data.

[Supabase runtime requirements](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes) · [Supabase migration workflow](https://supabase.com/docs/guides/local-development/database-migrations).

## Hosted verification gate

1. Confirmed the owner’s personal GitHub-linked identity (`Bashar-ALZURAIQI`), organization `eng-BZ` (`amscqxuqtpzucemrgkzg`), dedicated project `eng-bz-platform` (`dmzpwdivmcpdujscsnow`, `eu-central-1`, Free plan) using isolated `SUPABASE_HOME` and explicit profile YAML.
2. Scoped read-only inspection confirmed 19 applied migrations (`20261206090000`–`20261208080000`), `public` view exposure (`graphql_public` holds zero content objects), 5 private buckets, and zero pre-existing non-test records.
3. Verified real hosted Postgres grants and policies, Data API, Auth, Storage, CDN/signed-URL behavior, Security Advisor (`0` issues in clean state; `0` DB/RLS/function/storage issues and `1` Free-plan `auth_leaked_password_protection` warning when password users exist), Health Advisor (`0` issues), and application connectivity via the authorized exercise using synthetic records cleaned up in FK order.
4. Keep deployment and indexing gated. Begin Phase 05 only after explicit owner authorization.

# Architecture

Phase 05 adds a server-only owner SSR client and a request-scoped authorization contract for pages, route handlers and mutations. Public anonymous reads and trusted operator provisioning have separate clients and credentials. AAL1 permits enrollment and verification. AAL2 with a live session gates owner content, publication and Storage in PostgreSQL. This boundary remains in force independently of Next.js proxy routing. [Owner authentication](OWNER_AUTH.md).

Phase 06 uses the same boundary for the owner workspace. Admin reads and actions use the owner's session. Writes enter owner-checked invoker RPCs, then run narrowly scoped transactions inside the unexposed application schema. Public reads use a separate anonymous client with no privileges to read private drafts or originals. The approved local site remains the default provider. Select the Supabase content provider at build and runtime to render published records, appearance and SEO in an authorized environment. [Admin Command Center](ADMIN_COMMAND_CENTER.md).

Phase 07 extends the same workspace with a private Vault. The upload route enforces a real streamed byte ceiling before parsing multipart data, validates signatures and header dimensions, writes an opaque object under the live Auth user, and finalizes metadata only after proving the Storage object's bucket, path, owner, size and MIME type. Quotas compare metadata and Storage totals so orphans and incomplete deletions remain inside the safety budget. Listing, details, rename and review are owner/AAL2 RPCs; previews and downloads stream through authorized routes with no object path or signed URL in the response, and PDFs are attachment-only. No scanner exists, so `scan_state` stays `unavailable`. [Private Vault](PHASE_07_PRIVATE_VAULT.md).

Use one Next.js App Router application with TypeScript strict mode, React server components by default, and Tailwind CSS backed by shared theme tokens. Keep routes and rendering in `src/app`, components in `src/components`, and framework-light policy and presentation contracts in `src/lib`. Phase 00 renders English, Arabic and Turkish from typed dictionaries and approved public identity data.

As application features arrive, put authorization, publication policy, validation, and persistence at server boundaries. Route handlers and server actions share the same policy decisions. Public routes read minimal, explicitly allowed projections. Admin writes resolve the verified owner and required session assurance before persistence. Design input schemas with Zod or an equivalent when write surfaces are implemented.

Separate provider boundaries for auth and storage, GitHub imports, email, PDF rendering, and AI retrieval. Keep private credentials inside server adapters and use synthetic fixtures for tests. PostgreSQL and private storage become available after the isolation gate in Phase 04. Use transactions for publication, share redemption, and mutations with audit events. Consider Realtime only for a demonstrated authenticated workflow.

Keep ordinary content, translations, settings, and audience selections editable without redeployment. Use validated feature flags and section ordering. Structural changes use explicit code and migration review.

The route layer composes server-rendered content with a small client motion boundary. Appearance configuration is typed independently of renderer state and uses built-in defaults in Phase 03. A lazy Canvas module runs only when its scene is active. Existing publication and access adapters remain the only source of public editorial records. [Living Engineering Environment](MOTION_SYSTEM.md).

## Phase 04 data boundary

The approved visual site still reads the typed local projection. Phase 04 adds the persistence boundary without switching public rendering:

- `supabase/migrations/` is the ordered schema source of truth. Canonical tables live in `app`; only filtered `security_invoker` views are exposed in `public`.
- `src/lib/supabase/database.types.ts` is generated from the migrated schema, so table, view, enum, function and relationship types track the SQL.
- `src/lib/supabase/environment.ts` is a pure, strict Zod contract for the public project URL and anon key. It returns an explicit unconfigured result and refuses secret keys.
- `src/lib/supabase/server.ts` imports `server-only`, creates the anonymous client with RLS and throws when configuration is absent. There is no synthetic production fallback.
- `src/lib/design/appearance.ts` owns the versioned appearance contract and publishes data-only CSS variables. `src/lib/design/repository.ts` rejects invalid or unsupported published rows.
- `src/lib/content/repository.ts` remains the consumption interface. A future phase can implement the same interface with the Supabase adapter after the owner verifies the project.

No client component receives the service-role key, and no public view exposes private paths. Publication and appearance changes use security-definer functions in single transactions with audit events.

References for the foundation: [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [Next.js locale routing](https://nextjs.org/docs/app/guides/internationalization), [Tailwind with Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs).

# Phase 06 Admin Command Center

The owner accepted the Phase 05 technical implementation and authorized Phase 06 with synthetic identities. Real identity, email recovery and independent TOTP enrollment are owner-assisted. The approved public design and production indexing gate remain in force.

## Route and module map

| Route under `/<locale>/owner/admin` | Purpose                                                                       | Existing data boundary                                                                              | Requirements                            |
| ----------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `/`                                 | Overview with authoritative counts, readiness, recent edits and quick actions | Canonical content, current approvals and trusted audit                                              | ADM-01, ADM-03, AUTH-01                 |
| `/content` and `/content/<id>`      | Search, filter, edit and review canonical records by kind                     | `content_item`, subtype tables, per-locale translations and review, immutable publication snapshots | ADM-02, CNT-02, INT-02, INT-03, PRIV-01 |
| `/appearance` and `/portrait`       | Draft, preview and compare appearance, motion and derivative presentation     | Existing `AppearanceConfig`, version pointers, approved derivatives and private originals           | DS-05, POR-04, POR-05, POR-06           |
| `/seo`                              | Manually localized metadata, preview, redirects and restoration               | Existing `SeoConfig`, versions and indexing double-lock                                             | SEO-02, PRIV-02                         |
| `/activity` and `/settings`         | Audit summaries, supported options and links to security                      | Sanitized audit projection, provider health and owner settings                                      | ADM-03, ADM-04, AUTH-01                 |

`/admin` routes to the English workspace and localized traffic uses the existing owner route family. Security remains at `/<locale>/owner/security`. Future modules are labeled by phase. Phase 07 owns the secure private upload and delivery workflows.

## Implementation and verification checklist

1. Keep the existing owner session, database RLS and `SECURITY INVOKER` Data API convention. Each independent server read and action rechecks assurance. Mutations keep the trusted origin gate, and admin responses stay private and no-store.
2. Add the shared RTL layout and real overview metrics. Verify mobile and desktop navigation, keyboard access, theme and locale controls, and direct access denial.
3. Reuse canonical content and published snapshots. Test exact-language JSON blocks, incomplete drafts, manual review, draft changes invalidating approval, stale writes, one atomic publication, withdrawal and reversible archive.
4. Expose typed appearance, portrait and SEO editors over versioned transactions. Keep draft preview private, select only approved derivatives, and restore versions through the existing authorization boundary. Publish only synthetic material in verified environments.
5. Review operations, migration replay, type regeneration and advisors. Verify owner-denial cases, all 21 public paths, synthetic isolation and cleanup, local suites, final CI and parity. Track each requirement in [the traceability matrix](REQUIREMENTS_TRACEABILITY.md).

The private boundary follows request-level authorization and scoped database execution. [Next.js authentication](https://nextjs.org/docs/app/guides/authentication) · [Supabase database functions](https://supabase.com/docs/guides/database/functions).

## Implementation notes

The authenticated browser uses one owner workspace. Database RPC entry points use invoker privileges. Reserved write functions are in the unexposed `app` schema and recheck the Phase 05 live-session owner gate before writing. The only new application table is the owner-read `editorial_draft` table. Its pending canonical metadata protects live publication while translators edit the next revision. The existing immutable translation versions and review tables remain authoritative. A locked canonical row and a compare-and-swap timestamp serialize edits, review and publication. Archive and withdrawal preserve history and storage references.

Appearance and portrait share one version pointer. A selected portrait must be an approved derivative of a private original. When a portrait selection is published, the same transaction updates its public portrait binding. The derivative API rechecks authorization and streams bytes with no storage URLs in its response. Withdrawn and private assets are denied at the Data API and Storage layers. SEO is independently versioned and the indexing gates remain locked. Published configuration takes effect through the explicit anonymous Supabase public-content provider. The normal local preview continues to use the approved source repository.

The SQL suite is `npm run db:verify:admin`. Native and hosted exercises use the same admin acceptance helper and prove review-aware localization, withdrawal, restoration, private credential exclusion and versioned studio and portrait behavior. The authenticated production Chromium exercise accepts the isolated native status as standard input with `ENG_BZ_TEST_ADMIN=true`. Browser screenshots are retained under the ignored Phase 06 evidence directory. The public CI suite separately verifies unauthenticated admin route denial and preserves the public regression checks.

## Review boundaries

The reusable editor includes record metadata, revision-specific review, publication and reversible archive. Permanent deletion is intentionally unavailable: safe dependency inspection and cleanup for private originals and published derivatives depend on the Phase 07 asset lifecycle. The portfolio applies supported published palette, typography, layout, route overrides, home arrangement, featured records, header/footer and approved brand assets through the explicit Supabase public-content provider. Unsaved editor changes still appear in the component sample. A saved Home/About draft can also open in the protected `/owner-preview/[locale]/[page]/[revision]` route, which reuses the actual public page components and shared shell, header, motion and footer; the route rechecks owner/AAL2 authorization and is private/no-store and noindex. It does not cover every public route or claim exact parity across all viewports. The authenticated publication/restore exercise is implemented but remains unrun while the isolated native Supabase service is unavailable. Page visibility cannot hide routes or required navigation; unsupported portrait audiences remain non-operational until their consumers exist. Real owner activation/recovery and end-to-end live publication require separate owner participation. No Phase 06.1 migration or hosted operation is included.

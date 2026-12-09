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
4. Expose typed appearance, portrait and SEO editors over versioned transactions. Verify draft isolation, approved-only derivatives, restoration and indexing off. Publish only synthetic material in verified environments.
5. Review operations, migration replay, type regeneration and advisors. Verify owner-denial cases, all 21 public paths, synthetic isolation and cleanup, local suites, final CI and parity. Track each requirement in [the traceability matrix](REQUIREMENTS_TRACEABILITY.md).

The private boundary follows request-level authorization and scoped database execution. [Next.js authentication](https://nextjs.org/docs/app/guides/authentication) · [Supabase database functions](https://supabase.com/docs/guides/database/functions).

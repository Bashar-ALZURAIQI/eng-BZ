# Testing

Phase 09 native authentication tests use `ENG_BZ_TEST_ADMIN=true ENG_BZ_TEST_PORTFOLIO=true ENG_BZ_TEST_VAULT=true ENG_BZ_TEST_CV=true` with `npm run test:auth:local`. The synthetic scenarios cover audience composition, saved-draft preview, publication and restoration; independent portrait derivatives; exact CV rendition access; related-record withdrawal; populated Journey, credentials, research and Gallery; and the earlier Vault and CV flows. Use the isolated ledger and the scoped hosted exercise for direct authorization and cleanup evidence. Published results and identifiers are recorded in [progress](../PROGRESS.md).

## Phase 06 admin verification

`npm run db:verify:admin` applies the migrated schema and verifies explicit localized review, stale edits, draft isolation, role and AAL1 denial, revoked sessions, appearance/SEO restoration and maintenance. The production Chromium run uses `ENG_BZ_TEST_ADMIN=true` with `npm run test:auth:local` and the isolated native status on standard input. It exercises real AAL2, manual EN/AR/TR entry, private preview, public Turkish output, withdrawal, archive and restoration. `ENG_BZ_AUTH_SCREENSHOTS=true` retains masked screenshots under ignored `test-results/phase06-native`. Public browser coverage includes aliases, access denial and a full Axe audit during and after Arabic mobile entrance motion. It measures the actual button colors across theme-transition frames with a 4.5:1 floor.

Real Data API, RLS, Auth, Storage, signed delivery, portrait derivatives and versioned studios are verified by `npm run db:integration` and the authorized `npm run db:hosted -- --exercise`. The latter uses the isolated personal profile and performs scoped cleanup. The read-only `npm run db:hosted` independently verifies the hosted catalog and clean state.

Phase 06.1 adds unit coverage for appearance token generation, contrast, safe CSS, page/locale/theme specificity, effect overrides, configured baseline section order and supported portrait placement. `browser/phase06.spec.mjs` verifies direct admin/resource denial and the public homepage's rendered base-section sequence and EN/AR/TR direction. The local fixture has no education record, so Chromium does not assert that optional content section's presence. Preserve the existing transition-frame contrast and reduced-motion checks. The saved-draft `/owner-preview/[locale]/[page]/[revision]` route reuses the public Home/About components and shared shell, header, motion and footer; it requires live owner/AAL2 authorization and applies private no-store/noindex controls. The authenticated `ENG_BZ_TEST_ADMIN=true` exercise now covers draft isolation, preview, publication, scoped overrides, Home/About portrait placement, prior-revision restore, Phase 03.3 baseline restore and synthetic cleanup. It has not been run because the preserved native local Supabase service is unavailable. Do not treat the public browser suite or the studio sample as proof of owner publication/restoration or exact all-route preview parity.

Phase 07 adds Vault tests in three layers. `tests/vault-files.test.mjs` generates synthetic PNG/JPEG/WebP/PDF headers and checks signature detection, dimension parsing, per-format size limits, kind/MIME pairing and display-name sanitization. `npm run db:verify:vault` replays every migration in PGlite and asserts anonymous, unrelated and AAL1 denial, owner AAL2 finalize, storage-backed owner/size/MIME/missing-object rejection, idempotent retry, conflicting-checksum and path/format/size/dimension/maintenance rejection, quota exhaustion via `54000`, owner-only list/search/sort, details, timestamp-checked rename, approve/reject, orphan-aware usage totals, the filename constraint and the audit rows. `npm run db:integration` uploads a synthetic original through real Storage, finalizes through the Data API, repeats the finalize idempotently, lists/details/renames/reviews it, resolves the owner-only delivery lookup and compares the delivered bytes, rejects a mismatched size, denies anonymous/unrelated/AAL1 readers and removes the synthetic object and row. `browser/phase07.spec.mjs` checks that localized Vault pages and private preview/download routes fail closed without a live owner session and keep private no-store/noindex headers. Signature, dimension and size checks are validation, not malware scanning; `scan_state` stays `unavailable` because no scanner exists. The localized Vault UI is wired to these RPCs with EN/AR/TR labels, RTL-safe layout, bounded request-body enforcement, idempotent upload ids, attachment-only PDF delivery and an explicit confirmation dialog for approve/reject.

Phase 05 negative policy and default-denial cases run in `npm test`, `npm run db:verify` and `npm run test:browser`. `npm run db:integration` exercises the same boundaries on the isolated native Supabase runtime. After `npm run build`, feed its status JSON directly to `npm run test:auth:local`, with `PSQL` pointing at the isolated stack's PostgreSQL client. The production-build browser test starts the app on the container's loopback, provisions fictional identities, exercises EN/AR/TR, checks AAL1 and AAL2 and removes its own identities. Set `ENG_BZ_AUTH_SCREENSHOTS=true` to retain local masked screenshots under the ignored `test-results/phase05-native` path. The hosted exercise remains gated by the isolated profile. [Supabase isolation](SUPABASE_ISOLATION.md).

| Phase 05 identity or case                          | Verified boundary                                                                                                                                                                                                            |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Anonymous                                          | Protected pages redirect to localized sign-in. The session API denies access. Hosted RPC grants and direct Storage deny protected access. The 21 public routes continue to render.                                           |
| Unrelated authenticated or editable owner metadata | Real hosted RPC returns denied, and direct publication and Storage fail. Actual browser sign-in returns a generic localized error.                                                                                           |
| Reserved role, disabled or deleted owner           | Local SQL checks deny owner authority even with authenticated claims. Banned, removed and expired session rows cannot authorize owner operations.                                                                            |
| Verified owner at AAL1                             | The browser permits enrollment and challenge only. Private activity and direct SQL publication are denied, as is an upload to a private bucket.                                                                              |
| Verified owner at AAL2                             | The browser opens the Security Center and workspace and changes the password only after a fresh code and current credential. Real local and hosted private Storage and publication pass.                                     |
| Forged, expired or revoked session                 | A malformed browser cookie fails closed. SQL rejects expired and missing sessions. Native sign-out revokes current, other or all sessions. A revoked hosted token cannot use owner RPC.                                      |
| Renewal and recovery                               | The isolated provider refresh retained the live session and AAL2. A separately verified backup restored synthetic owner access after operator removal of a fictional lost factor. Actual owner recovery delivery is pending. |
| Origin, source and cache                           | Tests cover exact-origin rejection and fixed redirect paths. Browser checks verify scoped CSP, no-store and noindex. RLS, parameterized access and input validation cover the relevant direct data and form boundaries.      |

Phase 05 Lighthouse measurements used a local production build and default simulated mobile or desktop settings. Performance and accessibility were 96 and 100 on mobile `/en`, 100 and 100 on desktop `/en`, and 100 and 100 on the mobile Arabic unavailable-auth screen. LCP was 987 ms, 206 ms and 906 ms respectively. Chromium axe checks on the active Security Center passed in all three locales. These results exclude a deployed runtime and physical-device measurements.

Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run db:types`, `npm run db:verify`, `npm test`, `npm run build`, `npm run test:smoke`, and `npm run test:smoke -- --dev`. Smoke checks start a loopback server, verify redirection, localized output and RTL, live navigation anchors, preview indexing policy, brand icons, social preview, absent private or future routes, and the development-only design showcase. Run `npm audit --audit-level=high` and Git index/history scanning before publication. See [PROGRESS.md](../PROGRESS.md) for executed checks.

When the local development preview already runs on port 3000, use `npm run test:smoke -- --dev --reuse` to leave that server running. CI starts its own isolated loopback servers sequentially.

The unit suite also guards the approved brand palette, semantic contrast in both themes, locale message completeness and portrait page visibility. Contrast calculations follow the WCAG relative-luminance formula; body copy targets 4.5:1 and non-text boundaries target 3:1.

Install Chromium with `npm exec -- playwright install chromium` and run `npm run test:browser`. The Phase 02 suite checks all seven navigation groups at two viewport widths in EN, AR and TR, current link state, keyboard navigation, canonical and alternate metadata, themed accessibility samples and the synthetic project, skill and timeline workflows. Screenshots stay in the ignored `test-results/phase02-evidence` directory. The axe runs cover targeted WCAG rules and do not establish full conformance. See the [Playwright accessibility testing guide](https://playwright.dev/docs/accessibility-testing).

The Phase 03 browser suite covers persisted motion settings in all three languages, OS preference precedence, offscreen and hidden-tab suspension, route presets and history, touch budgets, the development motion controls, and home layouts at 320, 360, 390, 768, 1024, 1440 and 1920 CSS pixels. Targeted axe runs include active, reduced and off states. Visual evidence stays in the ignored `test-results/phase03-evidence` directory. Set `ENG_BZ_RECORD_MOTION=1` for the optional local recording. Production and development smokes cover the motion showcase route boundary.

The Phase 03.2 typography unit suite guards approved public font families, semantic roles, Arabic scaling and localized stage copy. The browser suite checks locale-specific font requests, computed typography, actual Turkish glyph delivery through Chromium DevTools, keyboard scrollers, layout across seven pages and seven widths, and representative dark and light views with axe. Production and development smokes cover the four showcase boundaries. The ignored `test-results/phase032-evidence` directory contains comparable captures, local font request measurements and Lighthouse JSON reports.

Phase 03.3 tests compact headings, active locale labels, RTL footer alignment and Contact in both themes. The density suite exercises all five templates at five counts, checks wrapping at 320 px, and exercises Turkish technology search, Journey order and optional imagery. The HTTP smokes verify the development-only density route and production 404 in EN, AR and TR. Local full-page before/after captures, computed layout data, populated previews, the production WOFF2 audit and Lighthouse reports belong in ignored `test-results/phase033-evidence`.

For comparable Lighthouse results, build and serve the production preview on loopback. Run Lighthouse 13.7.0 with Chrome headless against `/en` under the default simulated mobile configuration and the desktop preset. Keep both reports in the ignored `test-results/phase03-performance` directory. Compare performance, accessibility, best practices, SEO, LCP, CLS and JavaScript transfer with the same browser and settings. Preview indexing policy intentionally applies during these measurements. Physical-device behavior needs a separate check.

Frame sampling counts calls that redraw the actual Canvas in a foreground headless Chromium tab over four seconds. The sampled rate describes that Canvas workload on the test host. Physical-display frame delivery requires a separate measurement.

Expand browser coverage for cache policy, input validation and negative authorization as those surfaces arrive. Exercise backup and restore and multilingual PDF exports. Use synthetic values and report actual outcomes and environment.

Phase 01 manual browser checks cover desktop, tablet and mobile widths from 320 CSS pixels, English, Arabic RTL and Turkish, dark, light and system themes after reload, disclosure navigation, dialog and toast focus behavior, and Lighthouse accessibility, best-practices and SEO audits on the English, Arabic and showcase routes.

Review WCAG 2.2 AA, Core Web Vitals, responsive mobile/tablet/desktop, rendering and layout shifts. Target Lighthouse performance 90+ when practical, accessibility 95+, and SEO 95+. Resolve severe security findings and verify unauthorized private access fails before production.

## Phase 04 local database, SEO and theme tests

`npm run db:verify` applies all 26 ordered migrations to PGlite, then runs positive and negative tests:

- canonical items, organizations, articles, translations, revision-specific reviews and atomic three-locale publication;
- immutable translations and approvals after publication or withdrawal, blocked direct publication pointer writes and rejected stale or non-manual revisions;
- appearance draft isolation, single live pointer, rollback and restoration of the Phase 03.3 baseline;
- SEO Studio draft isolation, indexing gate lock, redirect/sitemap privacy exclusion and restoration;
- Portrait Studio draft isolation, private-original exclusion and withdrawal, plus restricted share-link expiry, revocation and redemption limits;
- deny-by-default grants and negative cases for unrelated users, reserved editors and deleted owner Auth users;
- `security_invoker` on all 31 public views and RLS on all 58 `app` tables. Private bucket checks include portrait object withdrawal, read-only public Storage operations and blocked redemption for withdrawn assets.

`npm run db:types` regenerates `src/lib/supabase/database.types.ts` from the migrated schema. CI runs both commands and fails on generated-type drift. The PGlite harness supplies local stand-ins for Auth users and Storage operation context. Real local Data API, Storage signing, RLS and restricted-share behavior are covered by `npm run db:integration`; hosted CDN behavior and Security Advisor checks follow the [hosted verification gate](SUPABASE_ISOLATION.md#hosted-verification-gate).

### Local full-stack integration

The committed `supabase/config.jsonc` and `supabase/supabase.lock` pin the local services. Start the stack with `npx supabase@3.5.0 start --runtime native`, then run:

```text
npx supabase@3.5.0 status --output-format json | npm run db:integration
```

The suite refuses a linked project or a non-loopback URL, compares every migration ID from the checkout, checks the catalog, and creates synthetic Auth users to exercise the real Data API and Storage services. It covers anonymous and unrelated-user denials, owner authorization, EN/AR/TR atomic publication and withdrawal, appearance/SEO draft-publish-restore, private originals, approved derivatives, blocked listing and signing, withdrawal, restricted-share expiry, revocation and redemption limits, and signed-URL lifetime. It locates the stack's bundled `psql` when `SUPABASE_HOME` is set, otherwise `PSQL` or `PATH`. Keep execution isolated and do not publish the Docker runtime's host proxy, which binds `0.0.0.0`; the native runtime binds `127.0.0.1`.

The appearance, SEO and adapter unit suites reject injected CSS strings, low-contrast palettes, duplicate sections or overrides, unapproved portrait derivatives, non-production/unverified SEO indexing, misleading student role labels, script-escaping payloads, non-HTTPS URLs, secret/service-role keys and silent production fallback. HTTP smokes also verify `/robots.txt`, `/sitemap.xml`, `x-default` hreflang, JSON-LD and baseline security headers.

`browser/phase04.spec.mjs` checks the compact icon theme control in EN, AR and TR at 320, 390, 768, 1024, 1440 and 1920 px. It verifies the absence of a `<select>`, localized accessible names, one checked option, persistence after reload, system color-scheme following, keyboard arrow selection, Escape close and focus return, zero horizontal overflow and targeted axe results.

Set `ENG_BZ_TEST_VAULT=true` for the authenticated browser harness to exercise
concurrent retry, corrupt upload rejection, same-size byte conflicts, the
stored SHA-256, transparent WebP preview, protected original download and
synthetic cleanup. It uses a live AAL2 session and the same loopback-only stack
as `test:auth:local`. Its browser UI checks cover list filters, details, image
preview, metadata rename and explicit approval/rejection, with Axe on English
light, Arabic RTL dark and Turkish system views. Opt-in screenshots use the
ignored `test-results/phase07-native` directory.

### Hosted integration verification

`npm run db:hosted` (`scripts/db-hosted-integration.mjs`) executes against the verified personal project `eng-bz-platform` (`dmzpwdivmcpdujscsnow`) using the isolated `SUPABASE_HOME` profile YAML and direct Windows-safe CLI execution (no `shell: true`). By default it uses read-only queries and verifies all 26 hosted migrations, 58 RLS tables, 84 validated foreign keys, 31 `security_invoker` views, 5 private buckets, all `app` functions with `search_path = ''`, cleanup and advisors. With separate authorization for synthetic writes, `npm run db:hosted -- --exercise` exercises Auth/Data API/Storage isolation, atomic EN/AR/TR publication and withdrawal, appearance/SEO baseline restoration, CDN and signed-URL lifetime on withdrawal, Security/Health/Performance Advisors, application connectivity (`readSupabaseEnvironment`, project-reference guard, `createSupabasePublicReader`, `fetchPublishedAppearance`, `fetchPublishedSeo`), and FK-ordered cleanup back to zero synthetic records.

## Phase 08 verification

Run the production Chromium exercise with `ENG_BZ_TEST_ADMIN=true`,
`ENG_BZ_TEST_VAULT=true` and `ENG_BZ_TEST_CV=true` against the preserved
isolated native stack. The hosted exercise verifies attestation, stored bytes,
scope, revocation and cleanup in the authorized personal project. Run
`node scripts/cv-render-evidence.mjs <output-directory>` to reproduce the
synthetic PDF matrix. Use Poppler and a second extraction reader plus visual
inspection, and keep PDF evidence outside Git.

## Phase 10 acceptance

- Set `ENG_BZ_TEST_GITHUB=true` to exercise the real local owner review and scheduler endpoints with controlled upstream GitHub responses. The browser harness creates and removes a temporary database attestation key.
- Set `ENG_BZ_TEST_CONTACT=true` for signed anonymous intake, escaped inbox rendering, optional notification, controlled reply and failed retry, archive and restore. The test uses loopback transport and reserved synthetic addresses.
- Set `ENG_BZ_TEST_ADMIN=true`, `ENG_BZ_TEST_PORTFOLIO=true`, `ENG_BZ_TEST_CV=true`, `ENG_BZ_TEST_VAULT=true` and `ENG_BZ_TEST_CARD=true` to exercise the production-build native browser regressions, card-only WebP withdrawal, actual QR decoding and vCard field exclusion. The browser suite consumes the isolated loopback status JSON.
- Run `npm run test:browser -- browser/phase10-search.spec.mjs` for keyboard, mobile, status announcements, cache reset, debounce and bounded search pagination. Run `npm run db:verify:admin` for exact-locale, withdrawal and direct authorization cases including forged staging and delivery proof denial.
- Run `npm run db:hosted -- --exercise` only after the [personal project identity and migration gate](SUPABASE_ISOLATION.md). It verifies protected RPCs with disposable keys and records, cleanup and hosted advisors.

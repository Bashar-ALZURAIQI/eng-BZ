# Progress

## Phase 00 — Foundation

- Verified the empty local workspace and initialized Git on `main`.
- Created the dedicated public GitHub repository under the verified owner and configured `origin`.
- Published the public-source controls in `f54b2fb`. The scanner's two tests and staged, history, and pre-push checks passed.
- Verified the Next.js preview with clean `npm ci`, lint, route type checking, four unit tests, a production build, and HTTP smokes in development and production mode. `npm audit --audit-level=high` reported zero vulnerabilities after updating PostCSS.
- The preview renders English, Arabic with RTL, and Turkish, with three live navigation anchors and all seven groups in the navigation manifest. It uses a decorative portrait placeholder.
- Published the tested application foundation in `d764cc2`.
- Completed 23 Phase 00 documents, 57 stable requirement IDs, and 16 roadmap phases. The documentation link and traceability checks passed, bringing the local suite to six tests.
- Published the architecture and requirements documentation in `8a054ab`.
- Published the Quality workflow in `df41ec1`. [GitHub Actions run 47326100360](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47326100360) passed the index and history scans, clean install, lint, typecheck, formatting, all six tests, build, production and development HTTP smokes, and npm audit.
- Verified [the local preview](http://127.0.0.1:3000) with HTTP 200 on all three locale routes. Browser-tested desktop and mobile Arabic layout, the Arabic-to-Turkish language switch, and the absence of horizontal overflow in the tested views.
- Configured Next.js to preserve the project-maintained `AGENTS.md`. CI checks that the development and production smokes leave tracked files unchanged.
- Windows toolchain verified with Node.js 24.18.0, npm 11.16.0, Git 2.53.0, GitHub CLI 2.103.3, and Codex CLI 0.154.0. ESLint 9.39.5 is deprecated and pinned for compatibility with the current Next.js ESLint plugin ecosystem.
- Phase 00 acceptance is satisfied. The next phase is 01, Brand Identity and Design System, pending owner authorization. The portrait and original CV remain pending for their later workflows. Playwright suites, Lighthouse audits, and production deployment are tracked for later phases.
- Remote Supabase access and resource changes are outside this phase.

## Phase 01 — Brand Identity and Premium Design System

- Owner authorized Phase 01. Verified that local and public `main` started at `16b723c`.
- Created the original vector identity, integrated the header wordmark, and added app icon and social image routes.
- Added semantic tokens, locally served licensed fonts, and persistent dark, light and system preferences across locale routes.
- Refined the three localized landing pages with the new identity, genuine nested navigation controls at narrow widths and reusable interface primitives. Prepared the static portrait stage with independently configurable desktop and mobile placement, drawing layers and foreground delivery.
- Preserved the interrupted local work in a recovery snapshot outside the public repository, then completed the component inventory for actions, navigation, surfaces, cards, timelines, tags, status, forms, overlays, state panels and future admin tables.
- Added the development-only showcase at `/en/design`. It renders the full token and component inventory, is excluded from production responses and returns 404 outside development.
- Added unit coverage for the approved brand palette, semantic contrast in both themes, locale message completeness and portrait page visibility. The suite now has 11 tests.
- Verified theme persistence after reload for dark, light and system preferences, including operating-system changes. Verified English, Arabic RTL and Turkish at 320, 360, 390, 768, 1000 and 1440 CSS pixels with no horizontal overflow, 44-pixel controls, disclosure navigation, dialog and toast focus behavior, skip-link focus and visible outlines.
- Lighthouse reported accessibility 100, best practices 100 and SEO 100 on the English, Arabic and development showcase routes.
- Reviewed dependencies: the lockfile is reproducible, `npm audit --audit-level=high` reported zero vulnerabilities, and Node, ESLint and TypeScript majors remain pinned pending a tested upgrade.
- Published the interface foundation in `8b46349`, the development showcase in `fc67304` and the documentation in `f22b457` to `origin/main`. [GitHub Actions run 47332973358](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47332973358) passed the staged and history scans, clean install, lint, typecheck, formatting, 11 tests, production build, production and development HTTP smokes, unchanged-tracked-file check and audit.
- Owner visual review of the Phase 01 identity and portrait placeholder remains the final acceptance step. The actual portrait derivative stays pending for its later phase.

## Phase 02 — Hybrid public site and homepage

- Verified public and local `main` at `9745bfd`. Preserved the OpenCode work in an access-restricted local recovery snapshot, with 30 copied files verified by hash.
- Baseline lint, typecheck, 20 unit tests, build and production HTTP smoke passed. Prettier flagged eight unfinished files. The first development smoke collided with the existing local server.
- Recorded the manual translation policy and added the canonical language-version, revision-review and structured content contracts. Integration and public route verification are in progress.
- Published the manual-content contract and policy in `a44e63f`. [GitHub Actions run 47413182832](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47413182832) passed.
- Integrated the OpenCode route shells, content-backed layout, responsive navigation and footer with the review-gated adapter. Only the previously approved identity and contacts are present in the public dataset. The unreviewed editorial drafts remain in local recovery.
- Verified all 21 public locale routes and localized metadata. A separate development route exercises project search, skills evidence, timeline filters and structured case-study rendering with fictional content. Production smoke confirmed that the examples and design showcase return 404.
- Lint, typecheck, 19 unit tests, production build and both HTTP smoke modes passed. The local development run reused the existing Phase 02 preview via `npm run test:smoke -- --dev --reuse`.
- Published the route and projection implementation in `0631955`. [GitHub Actions run 47415097341](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47415097341) passed. Added Playwright and axe to CI. Local Chromium passed all six tests, covering 42 public route/viewport combinations, exact language in nested case studies, focus and keyboard menus, interactive filters, and theme persistence. Axe found zero violations across the seven selected views. The initial hydration and contrast findings were corrected and retested.
- Reproduced the Windows dependency install with `npm ci` in an isolated local directory. `npm audit --audit-level=high` reported zero vulnerabilities.
- Preserved all 57 previous traceability IDs and added `INT-03` for manual publication and structured content. The technical Phase 02 scope is complete. Publishing real editorial entries and showing the approved portrait require owner input. Development screenshots are in `test-results/phase02-evidence`.

## Phase 03 — Living Engineering Environment

- Verified the clean start at `779ee7e`, local and remote parity, and successful [Phase 02 Quality run](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47415527724). No OpenCode process was visible.
- Recorded comparable production Lighthouse 13.7.0 baseline reports on Windows, Chromium 159. At 412 × 823 simulated mobile, performance/accessibility/best practices/SEO measured 72/100/100/66, LCP 775 ms and CLS 0.00075. At 1350 × 940 desktop, the scores were 100/100/100/66, LCP 238 ms and CLS 0.00036. The local reports are ignored under `test-results/phase03-performance`.
- Added the motion settings contract and localized visitor preferences. OS reduced motion remains authoritative over the full-motion option.
- Published the accessible preferences and presets in `5237ff8`. Integrated the route scenes and the cinematic placeholder. Chromium verified the seven presets, quieter nested routes, native history and suspension outside the viewport or in a hidden tab.
- Published layered route and portrait rendering in `bc7521c`. The [preferences](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47496754735) and [layered scene](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47497274343) Quality runs passed.
- Added the live development-only showcase, and tuned the Canvas workload and mobile layers after the first performance comparison. The final route smoke confirmed production returns 404 for the showcase in all three locales.
- Published the showcase, browser regression suite and rendering tuning in `439093b`. [Application Quality run](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47498004714).
- Final local verification passed on Windows with a clean isolated `npm ci`, lint, typecheck, formatting, 22 unit tests, production build, both HTTP smoke modes, staged/history/outgoing scans, and the high-severity dependency audit. Npm reported zero vulnerabilities. No project dependencies were added.
- Chromium passed 14 tests, including the opt-in recording. The retained Phase 02 suite checked 42 route/viewport combinations. Phase 03 added 21 home locale/width combinations, preset and history checks, touch budgets, motion persistence, keyboard access, reduced-motion precedence, and pointer-listener cleanup. Axe reported zero violations across the 13 targeted views. Fourteen PNG files and a 5.84-second WebM are in the ignored evidence directory.
- Lighthouse 13.7.0 used Headless Chromium 159 on Windows with an Intel Core i7-12650H. Mobile simulated 412 × 823, DPR 1.75, 150 ms RTT, 1,638.4 kbps and 4× CPU slowdown. Desktop used 1350 × 940, DPR 1, 40 ms RTT, 10,240 kbps and 1× CPU. The preview robots policy caused the crawlability audit to fail in both builds.

| Profile          | Performance | Accessibility | Best practices | SEO | LCP (ms) | CLS     | TBT (ms) |
| ---------------- | ----------- | ------------- | -------------- | --- | -------- | ------- | -------- |
| Mobile baseline  | 72          | 100           | 100            | 66  | 775      | 0.00075 | 2,001    |
| Mobile final     | 84          | 100           | 100            | 66  | 767      | 0.00028 | 639      |
| Desktop baseline | 100         | 100           | 100            | 66  | 238      | 0.00036 | 19       |
| Desktop final    | 98          | 100           | 100            | 66  | 241      | 0.00038 | 113      |

- Script transfer changed from 147,701 to 155,885 bytes. Foreground headless Canvas samples measured 40.7 redraws per second on desktop and 30.0 on emulated mobile over four seconds. The tested particle counts were 19 and 9, respectively. The mobile performance score and desktop Canvas sample remain below their targets. Physical-device performance and an indexable release audit are future verification.
- Phase 03 implementation and local acceptance checks are complete. All 58 requirement IDs and the manual publication gate were preserved. The approved portrait, reviewed editorial content, and persistent Appearance & Motion Studio remain future work. Phase 04, isolated Supabase foundation, requires explicit owner authorization.

## Phase 03.1 — Premium visual refinement and design review

- Continued from the clean Phase 03 handoff at `f73a68a`. Reused the existing baseline evidence in `test-results/phase031-baseline` and captured fresh measurements in `test-results/phase031-review`.
- Added a development-only review route at `/[locale]/design-review` with three complete homepage concepts, locale, theme and typeface switching, and a browser-rendered typography comparison. The route is noindex, absent from public navigation, and returns 404 in production. Public pages and the approved portrait placeholder remain unchanged.
- Installed locally served Fontsource candidates at `5.3.0`: Cairo, Noto Sans Arabic, Alexandria, Tajawal, Plus Jakarta Sans, Inter and Space Grotesk, alongside the current Manrope and IBM Plex Sans Arabic. No third-party font requests were introduced.
- Tuned Arabic display line height and spacing separately from Latin, removed Latin tracking and uppercase transforms from Arabic, and reduced the oversized hero scale. Final captures cover EN/AR/TR in dark and light at 320, 390, 768, 1024, 1440 and 1920 px: 108 concept screenshots and 12 typography screenshots, all with zero horizontal overflow.
- Added unit coverage for review copy completeness, development-only routing, synthetic-record isolation, locale-complete records and script-safe typeface resolution. Added Chromium coverage for all three concepts, locale/theme/typeface switching, 320–1920 px layout, nine typography candidates, Turkish diacritics and targeted axe checks. `npm test` passes 27 tests; `npm run test:browser` passes 15 tests with the opt-in recording skipped.
- Verified `npm run lint`, `npm run typecheck`, `npm run build`, production 404 for the review route and the full browser suite. A production `next start` preview measured Lighthouse 13.7.0 mobile 100/100/100/66 and desktop 100/100/100/66, with mobile LCP 0.8 s, CLS 0 and TBT 50 ms. SEO remains 66 because the preview robots policy is intentionally non-indexable.
- The development review concluded with the owner's selection of the Signature Hybrid and final typography pairing, recorded for Phase 03.2.

## Phase 03.2 — Signature hybrid public implementation

- Continued from the verified Phase 03.1 handoff at `d7d68d9`. Recorded the owner-approved MIX direction and the four approved font families in `807d929` before touching public rendering.
- On resumption, preserved and hash-verified the 24 changed and untracked files and 438 evidence files in an access-restricted local snapshot. Verified a complete Git bundle at `807d929`, confirmed the actual public head and published the documentation-only revision separately after 27 isolated unit tests and the public-source scans.
- The recovered working tree passed lint, typecheck, formatting and all 32 unit tests before further edits. Narrowed production font declarations to the required WOFF2 subsets and restored the two original comparison faces to the development-only review route. Four focused Chromium typography tests passed.
- Published the public typography increment in `46b1449`. Refined the recovered homepage so the approved name wraps naturally, the light theme uses a paper-like stage, and the shared engineering scene plays within the portrait composition. Retained the mobile navigation and made the footer links easier to scan.
- Applied Concept B as the homepage identity: a contained navy stage with cyan light, engineering grid, technical metadata and the branded portrait placeholder. Applied Concept A to editorial hierarchy: numbered section rules, asymmetric reading grids and restrained gold accents. Applied Concept C to navigation and internal-page clarity: compact controls, honest empty states and direct page composition.
- Replaced public font loading with Cairo (Arabic headings), Tajawal (Arabic body and interface), Space Grotesk (English and Turkish headings) and Plus Jakarta Sans (English and Turkish body and interface). Manrope and IBM Plex Sans Arabic remain only in the development comparison and future appearance settings. No third-party font request is made.
- Added semantic locale-aware typography roles, corrected the desktop display scale to a readable range, increased Arabic display line height and removed Latin tracking and uppercase transforms from Arabic. Turkish loads the Latin Extended subsets required for its diacritics. Brand palette, wordmark, monogram and social metadata are unchanged.
- Published the refined homepage and shared chrome in `fda01cc`. The remaining internal-page increment refines reading layouts, record lists, timeline, empty states and the structured case study. It adds a keyboard-accessible table and code scroller and isolates left-to-right values in RTL.
- The full local suite passed 32 unit and 24 Chromium tests, including the opt-in recording. Coverage includes actual Turkish glyphs, locale-specific font requests, Arabic line height and tracking, theme persistence, 147 route/width combinations and targeted axe views. The intermediate Linux typography run reported light-button contrast and Arabic narrow overflow. The homepage increment resolved contrast. The internal-page increment constrains page titles and the long contact address and improves browser failure diagnostics.
- Published internal layout, rich-content and production-preview isolation in `1348685`. Rebuilt and retested the 320px Arabic layout, all 147 width combinations and the rich-content accessibility views. The local axe suite reported zero violations across 21 targeted checks in the full run.
- Production network measurements at 390 × 844 transferred two WOFF2 font bodies and 49,636 bytes on `/en`, four bodies and 57,792 bytes on `/ar`, and four bodies and 90,304 bytes on `/tr`. All were same-origin and matched the approved language-specific families. The Turkish page loaded the extended Latin subsets. The project added no packages during Phase 03.2.
- Captured 111 screenshots and a 5.04-second video under ignored `test-results/phase032-evidence/after`. The 84 public page images cover all 21 routes at two widths in both themes. Additional images cover homepage details, mobile menus, typography, and development-only populated layouts.
- The [final Phase 03.2 application workflow](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47546256110) succeeded on `1348685`, including Ubuntu Chromium, both HTTP smoke modes, clean install, lint, types, formatting, unit tests, build, security scans and audit. The earlier typography and homepage runs exposed contrast and narrow RTL regressions that were addressed by the published application revision.
- Lighthouse 13.7.0 and Headless Chromium 159 measured `/en` using the same production loopback URL and simulated profiles for each pair. Mobile used 412 × 823, DPR 1.75, 150 ms RTT, 1,638.4 kbps and 4× CPU slowdown. Desktop used 1350 × 940, DPR 1, 40 ms RTT, 10,240 kbps and 1× CPU. Accessibility and best practices were 100 in all measurements. The preview `noindex` policy kept SEO at 66.

| Profile | Performance before → after | LCP before → after | CLS before → after | TBT before → after |
| ------- | -------------------------- | ------------------ | ------------------ | ------------------ |
| Mobile  | 72 → 74                    | 779 → 757 ms       | 0.00028 → 0.00034  | 1,945 → 1,533 ms   |
| Desktop | 96 → 100                   | 229 → 205 ms       | 0.00038 → 0.00052  | 164 → 72 ms        |

- Lighthouse recorded 69,716 → 50,236 bytes of English font transfer and 155,950 → 155,963 bytes of script transfer. Reports are in ignored `test-results/phase032-evidence/performance`. The mobile score target of 90 remains open.
- Phase 03.2 is technically closed. The owner rejected final visual acceptance of its layout and authorized Phase 03.3 refinement of the approved Signature Hybrid.

## Phase 03.3 — Professional UI/UX and adaptive content layout

- Verified `1348685`, its successful Quality run and local/remote parity. Preserved the unfinished documentation in a hash-verified, access-restricted snapshot outside Git. Published the technical closure separately in `d6123bc`.
- Captured 84 full-page baseline screenshots and computed styles across seven routes, three locales, two themes and two viewports. At 1440px in English dark mode, the About introduction was 388px tall, sections used up to 72px padding at each end, the home content directory was 891px tall and the shared footer was 482px tall. The Arabic footer capture showed the stretched wordmark separated from its RTL description.
- Introduced content-driven section spacing, compact locale codes with native accessible names, a desktop sticky header, a grouped RTL footer and visitor-facing empty states. Preserved the cinematic hero and the approved typography. Nine focused Chromium tests passed alongside lint, typecheck, unit tests and the development HTTP smoke.
- The adaptive portfolio templates serve the public pages and the isolated `/[locale]/design-layout` preview. Exercised 0, 1, 3, 12 and 75 fictional records, including long Arabic and mixed-script text, long technology labels, an optional local image and working project filters. Production returns 404 for the preview in all locales. Five targeted Chromium tests and both HTTP smoke modes passed.
- Published layout and navigation in `ee0a506` and adaptive templates in `53caef9`. The [layout run](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47608280596) and [template run](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47608618653) failed in Chromium. The accessible names needed to include the visible locale codes, and the homepage needed the established Arabic student wording. The four affected checks passed locally and the [repair workflow](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47608909483) succeeded on `d242ec0`. Existing assertions were retained.
- Published the shared homepage record previews and newest-first Journey in `88b5440`. The home density preview exercises projects, skills, research, credentials and Journey using the actual homepage components. See the [application workflow](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47609342860).
- At 1440 px in English dark mode, the homepage stage measured 572 → 541 px, the contact invitation 310 → 180 px, the About introduction 388 → 83 px and the footer 482 → 270 px. Arabic About introductory height measured 409 → 92 px, and its footer 485 → 273 px. The old 891 px directory is replaced by selective content previews.
- The production home requests 2 WOFF2 files and 49,636 encoded bytes in EN, 4 and 57,792 in AR, and 4 and 90,304 in TR. Chromium verified the script-specific fonts, Turkish Latin Extended subsets and same-origin delivery. The four approved families and portrait privacy contracts are preserved.
- Lighthouse 13.7.0 and Headless Chromium 159 measured the archived `1348685` and final application `88b5440` builds at the same production loopback URL `/en`. Each revision has three simulated mobile samples and one desktop sample. Both revisions scored 100 for accessibility and best practices and 66 for SEO under the preview indexing policy.

| Profile       | Performance before → after | LCP before → after | CLS before → after  | TBT before → after |
| ------------- | -------------------------- | ------------------ | ------------------- | ------------------ |
| Mobile median | 99 → 99                    | 759 → 755 ms       | 0.000342 → 0.000128 | 124 → 127 ms       |
| Desktop       | 100 → 100                  | 206 → 205 ms       | 0.000518 → 0.000462 | 0 → 0 ms           |

- Mobile scores were 89, 99 and 99 before and 99, 99 and 98 after. All final local samples exceeded the 90 target. The earlier Phase 03.2 score of 74 remains part of its historical evidence. English font transfer including headers stayed at 50,236 bytes. Script transfer measured 155,963 → 156,842 bytes. The mobile DOM shrank from 281 to 233 elements, and the longest task ranged from 145–339 ms before and 148–154 ms after. The varied baseline and similar median blocking time limit attribution to any single change. Physical-device and released-site measurements remain open.
- A final post-fix run on the exact current production build measured mobile performance 100, 100 and 100 (median 100), desktop 100, accessibility and best practices 100, LCP 756–769 ms mobile and 205 ms desktop, CLS 0.000128 and 0.000462, and TBT 61–68 ms mobile and 0 ms desktop. Font transfer was 50,236 bytes in two local WOFF2 files and script transfer 156,842 bytes, matching the preceding paired run. SEO remains 66 because the preview is intentionally non-indexable. All measurements use Lighthouse 13.7.0, Headless Chromium 159, simulated mobile throttling and a production loopback server.
- Final visual review exercised 252 route, width and theme combinations with zero overflow, 54 additional full-page width captures at 320, 768, 1024 and 1920 px, and the five templates at 0, 1, 3, 12 and 75 records. It exposed one real defect: homepage research previews inherited a two-column list grid without their index label, collapsing summaries into single-word lines at populated densities. Restored the decorative index in `ed46878` and added a browser assertion. The public sparse homepage is unchanged. All 60 requirement IDs are preserved.

## Phase 04 — Isolated Supabase, PostgreSQL and design foundation

- The owner accepted the Phase 03.3 design on 2026-12-06 and expressly authorized Phase 04. The accepted public composition, typography, palette, motion controls, branded portrait fallback and all 21 localized public routes become the default and recovery baseline.
- Planned Phase 04 scope: versioned appearance and design-token contracts, a normalized PostgreSQL schema, manual multilingual revisions and publication gate, deny-by-default RLS and grants, private storage boundaries, a server-only repository adapter, local migration and security tests, and complete documentation. Remote Supabase work remains gated by explicit identity, organization and project verification.

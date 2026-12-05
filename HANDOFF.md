# Agent handoff

Sanitized coordination record for the eng.BZ repository. It contains no secrets, private records, original prompts or machine-specific paths. Both development agents read this file before editing and update it after meaningful tasks and before stopping.

## Current handoff

- Phase: 03.2, public signature hybrid implementation and approved multilingual typography.
- Active agent: Codex, resuming the existing OpenCode implementation.
- Recovered and hash-verified 22 modified tracked files, two untracked tests and 438 evidence files outside Git. The access-restricted bundle verified the local tip `807d929`. Workspace hashes were stable during the copy.
- Published the reviewed documentation-only `807d929` increment separately after 27 unit tests on its archived tree. The rest of OpenCode's implementation remains under incremental review.
- Remote: `origin` is the verified public `Bashar-ALZURAIQI/eng-BZ` repository. Fast-forward pushes only; no history rewrite.
- Implemented the owner-approved MIX direction: Concept B cinematic stage on the homepage, Concept A editorial hierarchy for reading, and Concept C compact professional clarity for navigation and internal pages. The result is one system, not three concatenated pages.
- Replaced the public font imports with the approved local Fontsource families: Cairo for Arabic headings, Tajawal for Arabic body and interface, Space Grotesk for English and Turkish headings, and Plus Jakarta Sans for English and Turkish body and interface. Manrope and IBM Plex Sans Arabic remain installed only for the development comparison and future appearance settings. No third-party font request is made.
- Added semantic locale-aware typography tokens, corrected the oversized display scale, restored Arabic line height and removed Latin tracking and uppercase transforms from Arabic. English and Turkish load the Latin Extended subsets needed for Turkish glyphs.
- Refined the homepage hero, section rhythm, explore index, project and research presentation, header controls, footer, internal-page headers, filters, timeline, empty states, case-study layout and rich-content typography. The existing motion architecture, portrait contracts, manual multilingual gate, privacy levels and development-route isolation are preserved.
- Added focused unit and Chromium coverage for approved fonts, locale typography, Turkish glyph coverage, Arabic line height, viewport containment, mobile navigation, theme persistence and exact-language copy. `npm test` passes 32 tests. `npm run test:browser` passes 22 tests with the opt-in recording skipped.
- Visual evidence stays in the ignored `test-results/phase032-evidence/`. Final owner visual acceptance remains pending. Phase 04 must not begin without explicit owner authorization.

## Archived Phase 03.1 handoff

- Phase: 03.1, premium visual refinement and design review.
- Added the development-only `/[locale]/design-review` route with three complete homepage concepts, locale, theme and typeface switching, and a browser-rendered typography comparison. The route is noindex, absent from public navigation and returns 404 in production.
- Installed locally served Fontsource candidates at `5.3.0`: Cairo, Noto Sans Arabic, Alexandria, Tajawal, Plus Jakarta Sans, Inter and Space Grotesk, alongside the previous Manrope and IBM Plex Sans Arabic. No third-party font request was added.
- Evidence: 108 concept screenshots plus 12 typography screenshots covering EN/AR/TR, dark and light, at 320, 390, 768, 1024, 1440 and 1920 px, all with zero horizontal overflow. Files stay in the ignored `test-results/phase031-review`.
- Owner decision: select a concept and a final typography pairing. The owner selected the Signature Hybrid direction and the Cairo/Tajawal/Space Grotesk/Plus Jakarta Sans pairing, recorded in Phase 03.2.

## Archived Phase 03 handoff

- Phase: 03, Living Engineering Environment.
- Starting revision: `779ee7e`, in sync with the verified public `main`. No active OpenCode process was visible.
- Published application increments: `5237ff8` preferences and preset contracts, `bc7521c` layered route and portrait rendering, and `439093b` localized live showcase, adaptive rendering and regression checks. See [PROGRESS.md](PROGRESS.md) for run links and measurements.
- Verified the production build, both HTTP smoke modes, 22 unit tests, 14 local browser tests with recording, 13 targeted axe views, dependency audit and staged, history and outgoing-tree scans. The 21 public locale routes and all 58 requirement IDs are preserved.
- Development preview: `/en`, `/ar`, and `/tr`. The motion showcase is at `/[locale]/design-motion` in development. The screenshots and local recording stay in ignored `test-results/phase03-evidence`; Lighthouse and frame samples stay in `test-results/phase03-performance`.
- Owner input: approved portrait derivative and reviewed editorial records. Physical-device checks, persistent Appearance & Motion Studio, media storage and publishing belong to the later authorized workflows.
- Next phase recommendation: Phase 04, isolated Supabase foundation, after owner authorization. Start with identity and project verification against [the isolation specification](docs/SUPABASE_ISOLATION.md).

## Archived Phase 02 handoff

- Phase: 02, Hybrid Public Website and Homepage.
- Active agent: Codex, resuming OpenCode's existing files.
- Verified starting revision: `9745bfd`, with public `origin/main` and local `main` in sync.
- Recovery: nine changed tracked files and 21 untracked files were copied and hash-verified outside the repository before editing.
- Baseline: lint, typecheck, 20 unit tests, build and production HTTP smoke passed. Formatting flagged eight files. Development smoke reached a development-server lock because a local preview was already running.
- Authorization: editorial translations are owner-entered in EN, AR and TR. Preserve unreviewed records as drafts. Phase 03, remote Supabase and deployment remain outside scope.
- Published `a44e63f` with the canonical localization contract and policy.
- Latest verified application revision `0631955` passed [Quality run 47415097341](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47415097341) on public `main`.
- Integrated all seven public groups, shared layout, project and Journey explorers, and skills evidence in `0631955`. Exact-locale rendering and metadata use the reviewed record boundary. Unreviewed handoff material is preserved in the private recovery snapshot.
- Executed lint, typecheck, formatting, 19 unit tests, build, staged and historical scans, and both HTTP smoke modes. Chromium passed six browser tests across 42 route/viewport combinations. Axe found no violations in seven targeted views. Screenshots are ignored by Git and are available under `test-results/phase02-evidence`.
- The Phase 02 interfaces are ready for owner-entered translations and review. Projects, original credentials, research entries, expanded skills and Journey events await approved content. Do not begin Phase 03 without authorization.

## Archived Phase 01 state

- Phase: 01, Brand Identity and Premium Design System.
- Primary agent: Codex, temporarily paused at its usage limit.
- Active agent: OpenCode, secondary development agent, continuing the authorized Phase 01 scope.
- Last verified public commit: `f22b457` (`docs: record the phase 01 design system and handoff`). Local `main` and `origin/main` matched at publication.
- Publication increments: `8b46349` interface foundation, `fc67304` development showcase, `f22b457` documentation.
- Remote: `origin` is the verified public `Bashar-ALZURAIQI/eng-BZ` repository.
- GitHub Actions: [Quality run 47332973358](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47332973358) passed all gates for `f22b457`.
- Working tree: the Phase 01 changes that were preserved from Codex were completed, committed and pushed. Publication evidence was then recorded in `PROGRESS.md` and traceability.
- Recovery snapshot: taken outside the public repository before any edit. It is not published.

### Completed

- Phase 00 foundation, public-source controls, documentation, localized preview and GitHub Actions quality workflow.
- Phase 01 vector identity, wordmark integration, favicon, app icons and social preview.
- Semantic tokens, locally served Manrope and IBM Plex Sans Arabic, dark, light and system themes with persistence.
- Localized English, Arabic RTL and Turkish homepage refinement with responsive header, disclosure navigation and footer.
- Reusable interface primitives for actions, navigation, surfaces, cards, timelines, tags, status, forms, overlays, state panels and future admin tables.
- Static portrait stage with decorative placeholder, desktop and mobile placement tokens, focal point, scale, glow and explicit page visibility.
- Development-only design showcase at `/en/design`, returning 404 in production.
- Contrast, brand palette, locale message and portrait contract unit tests.
- Documentation, traceability, decisions and this handoff record synchronized with the implementation.

### Task at closure

Phase 01 implementation, verification and publication are complete. The active agent recorded the final publication evidence and closed the handoff. Awaiting owner visual review.

### Remaining Phase 01 work

- Owner visual review of the identity, homepage and portrait placeholder.
- Replace the placeholder only after an approved portrait derivative exists; that work remains in a later portrait phase.
- Browser automation remains a later testing addition; Phase 01 used manual browser inspection and Lighthouse.

### Relevant modified files

- `src/app/[locale]/page.tsx`
- `src/app/[locale]/design/page.tsx`
- `src/app/[locale]/design/showcase.module.css`
- `src/app/home.css`
- `src/app/ui.css`
- `src/app/globals.css`
- `src/app/brand-icons/[size]/route.tsx`
- `src/components/ui.tsx`
- `src/components/fields.tsx`
- `src/components/overlays.tsx`
- `src/components/portrait-stage.tsx`
- `src/components/portrait-placeholder.tsx`
- `src/lib/portrait.ts`
- `src/lib/messages.ts`
- `scripts/smoke.mjs`
- `tests/design-system.test.mjs`
- Documentation and governance files.

### Verification commands at Phase 01 closure

At handoff publication, the following passed locally:

- `npm run lint`
- `npm run typecheck`
- `npm run format:check`
- `npm test` — 11 tests.
- `npm run build`
- `npm run test:smoke`
- `npm run test:smoke -- --dev`
- `npm run security:staged`
- `npm run security:history`
- `npm audit --audit-level=high` — zero vulnerabilities.
- Browser checks: English, Arabic RTL and Turkish at 320, 360, 390, 768, 1000 and 1440 CSS pixels; no horizontal overflow; dark, light and system themes after reload; disclosure navigation, dialog, toast and focus checks.
- Lighthouse on English, Arabic and the development showcase: accessibility 100, best practices 100, SEO 100.

### Known failures

None at handoff time.

### Known warnings and blockers

- ESLint 9 is deprecated but pinned to the version compatible with the current Next.js ESLint plugin.
- `@types/node`, ESLint and TypeScript majors are intentionally held until a tested upgrade is authorized.
- The portrait remains a decorative placeholder; no approved derivative is available.
- Owner design review is the remaining Phase 01 acceptance step.

### Next action at Phase 01 closure

Request owner visual review of the published Phase 01 preview. Do not begin Phase 02 without explicit owner authorization.

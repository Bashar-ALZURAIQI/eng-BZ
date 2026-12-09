# Agent handoff

Sanitized coordination record for the eng.BZ repository. It contains no secrets, private records, original prompts or machine-specific paths. Both development agents read this file before editing and update it after meaningful tasks and before stopping.

## Current handoff

Phase 06.1 is owner-authorized and Copilot is the sole active development agent. Six implementation increments are published through `06337850ffc3418f66fd8a70619759cf0abaf30a`; all six Quality workflows passed, including [48346129234](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48346129234). Documentation closeout `d129ccac03af0461ffdc23140a71136ec995ea94` passed Quality workflow [48347759303](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48347759303). Final status commits `d824155a3a2c7efcb94586cc481e6668456b7cb1` and `5d6d73b3d325359669fdd830005ef3340e8d4323` were pushed together; tip `5d6d73b3d325359669fdd830005ef3340e8d4323` passed [48349639994](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48349639994). Final evidence commit `8031900b4890e469db917317abfc6e60facffe46` passed [48351677546](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48351677546). The isolated `.phase061-git` publication metadata is fast-forwarded to canonical `origin/main`; checkpoint refs remain preserved in the original Copilot Git metadata. The authenticated native DB and AAL2 browser exercises passed with synthetic data and verified cleanup.

- Scope implemented in code/docs: supported appearance, motion, portrait and page-override consumers; EN/AR/TR studio labels; protected saved-draft Home/About full-page preview; synthetic owner publish/restore harness; and Phase 07/deletion boundaries. All 67 requirement IDs and 24 migrations remain; no migration was proposed or applied.
- The previous recovery inventory preserved 37 files with matching SHA-256 hashes. A refreshed restricted snapshot contains all 45 then-modified or untracked files, with every source/snapshot hash matched. Latest free space after final local verification: C: 3.34 GiB; D: 20.76 GiB.
- The documentation increment passed `node --test tests/admin-contracts.test.mjs` (6/6), `npm run format:check`, staged and history security checks, the commit hook and the pushed Quality workflow. The previously completed source-worktree checks remain: `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test` (70/70), `npm run build`, both smoke modes, Chromium (32 passed, one opt-in recording skipped), `db:types`, both database verifiers, and `npm audit` (zero vulnerabilities).
- The localization increment is published as `3cf3b85cf1d876fefb3b65961899d4ed9ddcf457`. Its focused EN/AR/TR dictionary test, lint, typecheck, formatting, and GitHub Quality workflow [48322881981](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48322881981) passed. The first typecheck exposed `string` versus the effect-name union in `includes`; defining the existing effect list as a readonly tuple fixed it.
- The appearance/motion runtime increment is published as `88091f402b1c7c2a296efeaebb6d5ae6187a2657`. Its 19 focused appearance/admin tests, lint, typecheck, formatting, staged/history/push scans and GitHub Quality workflow [48325896246](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48325896246) passed. Chromium passed 32 tests with one existing opt-in motion recording skipped.
- The page/portrait increment includes shared Home/About rendering, featured record ordering/default selection, published education cards, and motion-layer gating for approved portrait effects. Its focused suite passes 20/20; lint, typecheck and formatting pass. Commit `0347623ff5b110cafe9397af68c00ae5d7a94143` is published; its Quality workflow passed.
- The protected-preview increment passes 71 unit tests, 32 Chromium tests (one optional recording skipped), lint, typecheck, formatting, production build, staged/history scans, and syntax checks. The browser suite verifies anonymous denial, no-store/noindex headers and localized public pages; Quality workflow [48330610505](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48330610505) passed.
- Docker native verification passed `npm run db:integration` and `npm run test:auth:local` using the reused isolated runtime and volume. The synthetic owner obtained a live AAL2 session and completed protected preview, draft-isolation, publish/restore, override, motion and Home/About placeholder checks. Cleanup counts are zero for synthetic Auth users, owner accounts and browser test content; publication foreign keys remain valid. The dedicated container is stopped, its volume remains preserved, and its temporary Git pointer file was removed. No hosted Supabase resource or real owner was used.
- The Copilot worktree's all-ref `security:history` scan still finds unapproved author/committer metadata in checkpoint commits `080887c600f01cb2b755fa636a58015dc471518d` and `bc048a58876ca7ba20b2d80a2535ad18ec29e89d`. Both refs and objects remain preserved in that separate repository. The independent publication checkout excludes those refs and passed the unchanged history scanner before and after the docs push; never rewrite checkpoint history, widen email rules or change scanner behavior.
- The browser UI exercise used the branded portrait placeholder, not a synthetic approved derivative through Portrait Studio; the DB integration suite verified approved-derivative delivery. Before/after screenshots are local-only. Physical-device review and Lighthouse remeasurement were not performed.
- Commits `06337850ffc3418f66fd8a70619759cf0abaf30a`, `d129ccac03af0461ffdc23140a71136ec995ea94`, `d824155a3a2c7efcb94586cc481e6668456b7cb1`, `5d6d73b3d325359669fdd830005ef3340e8d4323` and `8031900b4890e469db917317abfc6e60facffe46` are pushed fast-forward. The final evidence revision's Quality workflow [48351677546](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48351677546) succeeded. The isolated publication worktree matched `origin/main` and was clean at `8031900b4890e469db917317abfc6e60facffe46`. The original Copilot Git metadata and recovery data remain untouched.
- Phase 06.1 is ready for owner review. No real owner activation, hosted Supabase access, Phase 07 work, deployment or indexing was performed.

## Archived Phase 06 closure

Phase 06 is authorized after technical acceptance of Phase 05. Codex is the sole active developer. The clean starting revision was `f4cd347`, with 57 commits. Use synthetic owner sessions and the Phase 05 live-session and AAL2 gates. Real owner activation and Phase 07 require separate owner involvement. See [the module map and verification plan](docs/ADMIN_COMMAND_CENTER.md).

- The recovery snapshot matched nine files by hash. The planning commit `2986ce2` was published. Read-only hosted inspection found 21 applied migrations, with the overview migration pending. The private schema work uses three forward migrations, including one RLS draft-metadata table. All 24 replayed under PGlite and applied to the reused, unlinked native container. The real native integration passed project and credential workflows, appearance and SEO isolation/publication/restore, portrait derivative isolation/publication/restore and existing auth and Storage checks. The admin SQL suite verified stale writes, maintenance and revoked-session denial.
- On the final resumption, an external restricted recovery copy matched 54 files by hash. Local and hosted histories matched all 24 migrations. The native production Chromium exercise passed authenticated EN/AR/TR project creation, partial draft, persisted preview, review and publication, public Turkish detail, withdrawal, archive, restore and screen rendering. The Arabic light mobile contrast issue reproduced at 1.86:1 while button colors were interpolated. The fix switches the text and background together and retains the entrance animation. The full motion showcase Chromium suite passed five tests with the optional recording skipped.
- Published the backend as `5cd609f`, the contrast repair as `eb1966e` and the private workspace as `ec66e40`. Both native and hosted live suites verified duplicate-create idempotency, one winning publication among two simultaneous requests, private credential and original-media exclusion, and versioned studio and portrait restoration. Both environments were cleaned. The native stack is stopped with its volume preserved. Hosted Security and Health returned zero issues after cleanup. Performance retains its grouped `multiple_permissive_policies` finding and the Free-plan password protection warning appears while synthetic password users exist.
- The public reader and browser exercise are published as `8e9ced9`. The stable browser run passed all 32 tests, including opt-in recording, after a development hot reload interrupted two navigations in the preceding run. No browser assertions or retries were changed. Build, both smokes, type generation, database suites, 65 unit tests and npm audit passed. Review screenshots are local and ignored by Git. The next action is owner review using the Arabic guide. Real account activation requires a separate secure procedure. Phase 07 awaits owner authorization.

## Archived Phase 05 handoff

The owner accepted Phase 04 and authorized Phase 05. Codex recovered 39 working files into a verified external snapshot at continuation. Work started from `50e0aed` with 51 published commits. The [owner authentication guide](docs/OWNER_AUTH.md) records the threat model, verification and activation steps. Real identity provisioning and recovery-channel confirmation require secure owner participation. Phase 06 awaits separate authorization.

- Published the documentation baseline in `9fc2584`. Phase 05's first database increment passed 20 migrations under `db:verify` and the unlinked loopback-native PostgreSQL 17.12 service. Real local checks passed for AAL1 denial, TOTP AAL2, public RLS, private Storage, provider audit projection, other/global sign-out, signed URL expiry and disabled registration. `db push --dry-run` identified only migration `20261208100807` after verifying the dedicated hosted identity.
- Published `e9a3298` and `19e03e4`. The second increment moved Auth-table privilege elevation out of Data API schemas while retaining public invoker RPC guards. The authorized hosted exercise and cleanup passed on all 21 migrations with zero clean-state Security and Health findings. The localized production-build Chromium exercise passed, including correct and incorrect current-password handling. Owner-only provisioning remains pending.
- Published the owner UI in `35000fc`. The Quality run for that revision stopped on formatting in the native browser harness. The follow-up formats the harness and exercises a separately named backup authenticator. The final revision's Quality result and Git parity are verified externally after publication.
- The owner authorized disabling public signup. The isolated CLI preview changed only `auth.enable_signup`. A follow-up public probe confirmed HTTP 422 `signup_disabled` and that email login stays enabled. The hosted read-only suite reconfirmed all 21 migrations and zero synthetic records. The existing Performance Advisor warning remains under review for policy semantics.
- Local results before publication: 59 unit tests, 29 browser tests, one existing optional motion recording skipped, both HTTP smokes, formatting, typecheck, lint, migration regeneration/verification, production build, public-source scans and no npm audit vulnerabilities. The owner review preview uses loopback and the owner Auth integration remains disabled in that runtime. No Auth credentials are required to review public routes.
- `89da66a` corrected a provider-reported factor-name conflict. The production-build browser harness verified distinct primary and backup factors. Direct native Auth checks verified same-session refresh at AAL2 and synthetic recovery with the backup after trusted removal of the lost primary. The native repeated-credential check denied all 36 attempts without a 429. The managed hosted provider enforced HTTP 429 on attempt 33 in its bounded synthetic check. Scoped local cleanup returned Auth, owner, content, Storage, audit and generated studio counts to zero. The isolated Supabase container is stopped with its volume preserved.

## Archived Phase 04 handoff

- Closing agent: Codex. Recovered OpenCode and Antigravity work from `cc0bef5`, which matched public `origin/main` at 49 commits. Verified a restricted external recovery copy of all 13 unpublished files and both Git diffs. OpenCode's published local integration is in `1df3914`, and the hosting evaluation is in `a0ad222`.
- Completed real local full-stack verification with Supabase CLI 3.5.0's experimental stack backend on the native Linux runtime inside an isolated container with no published ports. PostgreSQL 17.12 applied all 18 migrations. Every listener was `127.0.0.1`; a second container on the same Docker bridge received `ECONNREFUSED` for API 54321 and database 54322. The Docker stack runtime and legacy `supabase start` were rejected because their host proxies bind `0.0.0.0`.
- `npx supabase@3.5.0 status --output-format json | npm run db:integration` passed with synthetic records: 57 RLS tables, 82 validated foreign keys, 31 Data API views, 5 private buckets, anonymous/unrelated/owner isolation, EN/AR/TR atomic publication and withdrawal, appearance and SEO draft-publish-restore, private originals, approved derivatives, blocked listing and signing, withdrawal, restricted-share expiry, revocation and redemption limits, and signed-URL lifetime.
- Local gates passed after the change: formatting, lint, typecheck, 55 unit tests, `db:verify`, `db:types` without drift, build, production and development HTTP smokes, three focused Phase 04 Chromium tests, `security:staged`, `security:history` (436 entries) and `npm audit --audit-level=high` (0 vulnerabilities). [Quality run 48000160169](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48000160169) passed every step for `1df3914`, and [run 48000347109](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48000347109) passed for the evidence follow-up `a31c9c0`.
- Both local stacks were stopped after verification. The preserved Supabase volumes remain; no containers or listeners for 54321, 54322, 21478 or 28566 remain. The native probe container was removed after its bind-mounted evidence and stack state were retained.
- Documented the provider-independent Phase 14 hosting scorecard for Vercel, Render and Cloudflare Workers in [DEPLOYMENT.md](docs/DEPLOYMENT.md#phase-14-hosting-evaluation). It covers Türkiye connectivity, cold starts, uptime, domain portability, rollback, outage behavior, backup/recovery and cost. No provider was selected or deployed. [Quality run 48001653292](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48001653292) passed for `a0ad222`.
- Hosted target independently verified with pinned CLI 3.5.0 and the explicit isolated personal profile. The account is Bashar-ALZURAIQI, the organization eng-BZ and the project `eng-bz-platform` in Frankfurt. All 19 hosted migrations match the repository, including `20261208080000_function_search_path_hardening.sql`. All application functions have an empty search path.
- Preserved Antigravity's live synthetic Auth, RLS, Data API, private Storage, public derivative, publication/withdrawal, signed URL and CDN evidence. Independently confirmed zero synthetic Auth, owner, content, Storage or audit artifacts, and the baseline Appearance and SEO revisions. Security and Health reported zero issues in the clean state. Performance had one warning for multiple permissive policies and two informational findings. The Free-plan Auth password warning during the synthetic run is recorded in [the isolation handoff](docs/SUPABASE_ISOLATION.md).
- `npm run db:hosted` verifies the hosted account, migration history, catalog, cleanup and advisors read-only. The synthetic exercise requires `npm run db:hosted -- --exercise` and the verified isolated personal profile. The committed service lock remains unlinked for reproducible local work.
- The 67 requirement IDs, accepted design and provider-independent hosting evaluation remain in force. The public app stays non-indexable. The next action is owner review of Phase 04. Phase 05 and 06, portrait publication and hosting deployment remain separately authorized work.

## Archived Phase 03.3 handoff

- The public site keeps Home, About, Projects, Research, Credentials, Journey and Contact in EN, AR and TR. The local preview starts at `/en`, `/ar` and `/tr`.
- The final published application tip is `ed46878`; this documentation increment follows it on public `main`. Fast-forward pushes only, with local and remote parity verified after publication. The working tree is clean after that publication.
- Compact shared spacing and the desktop sticky header fit the content. Mobile retains the primary and language disclosures, theme and motion controls. The RTL footer keeps the intact wordmark with its Arabic description.
- The homepage shows identity, profile and contact with approved content. Featured projects, technical expertise, research, credentials and Journey appear as their reviewed records become available. Dedicated routes provide a compact empty state and a relevant next action.
- Inspect actual populated templates at `/[locale]/design-layout` in development. Select Home, Projects, Research, Credentials or Journey and 0, 1, 3, 12 or 75 fictional records. The route returns 404 in production for every locale. Evidence lives in ignored `test-results/phase033-evidence`.
- Application increments are `ee0a506`, `53caef9`, `d242ec0`, `88b5440` and `ed46878`. The [accessibility repair workflow](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47608909483) passed. See the [application workflow](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47609342860) and [progress record](PROGRESS.md). This documentation increment closes the phase.
- Final local Lighthouse mobile samples were 99, 99 and 98. A post-fix rerun on the exact current production build measured 100, 100 and 100 (median 100) mobile and 100 desktop. Desktop performance, accessibility and best practices were 100. The comparable Phase 03.2 reruns and raw reports are recorded with the layout and browser evidence.
- Final review covered 252 route, width and theme combinations with zero overflow and 54 additional full-page width captures. It corrected one populated-density defect in the homepage research preview and added a regression assertion. All 60 requirement IDs are preserved. The final run passes 32 unit tests and 25 of 26 browser tests, with the opt-in motion recording skipped. Both HTTP smoke modes, lint, typecheck, formatting, build and the high-severity audit pass.
- Keep public content in the reviewed projection. All EN/AR/TR versions must be owner-authored and reviewed at the publishing revision. Shared metadata remains canonical. The portrait stays branded until an approved derivative is available.
- The owner accepted the Phase 03.3 design on 2026-12-06 and authorized Phase 04. The approved design is the default and recovery baseline.

## Archived Phase 03.2 handoff

- Phase: 03.2 technical closure and Phase 03.3 preparation.
- Active agent: Codex, resuming the existing OpenCode implementation.
- Recovered and hash-verified 22 modified tracked files, two untracked tests and 438 evidence files outside Git. The access-restricted bundle verified the local tip `807d929`. Workspace hashes were stable during the copy.
- Published the reviewed documentation-only `807d929` increment separately after 27 unit tests on its archived tree. Subsequent increments are `46b1449` for public typography, `fda01cc` for the homepage and shared chrome, and `1348685` for internal layouts and browser verification.
- Remote: `origin` is the verified public `Bashar-ALZURAIQI/eng-BZ` repository. Fast-forward pushes only; no history rewrite.
- The applied MIX uses the cinematic homepage scene, editorial reading layouts and compact shared navigation. Public Arabic uses Cairo and Tajawal. Public English and Turkish use Space Grotesk and Plus Jakarta Sans. The production font audit and historic development comparison are independent.
- Local verification passed lint, typecheck, formatting, all 32 unit tests, the production build, both smoke modes and 24 Chromium tests with recording enabled. The later narrow-layout changes passed three targeted browser checks in addition to build, unit and smoke checks. See [the progress record](PROGRESS.md) for GitHub Actions and Lighthouse evidence.
- [Quality run 47546256110](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/47546256110) passed on `1348685`. Final Lighthouse scores were 74 mobile and 100 desktop, with 100 for accessibility and best practices. The mobile target remains 90. The ignored `test-results/phase032-evidence/` contains matching screenshots, font requests, performance reports and the recording.
- The owner declined visual acceptance of Phase 03.2 and authorized Phase 03.3 to refine density, reading hierarchy, navigation and RTL composition. Preserve the Signature Hybrid, the approved fonts and the public portrait placeholder. Phase 04 requires explicit authorization after owner acceptance.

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

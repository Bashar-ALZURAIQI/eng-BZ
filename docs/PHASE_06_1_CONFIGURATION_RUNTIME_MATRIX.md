# Phase 06.1 configuration-to-runtime matrix

Phase 06.1 is limited to the owner-authorized Phase 06 completion: connect
supported appearance, motion, portrait and page settings to their public
consumers; maintain complete EN/AR/TR studio labels; and verify the safe
boundaries. It preserves all 67 requirement IDs, the existing database
migrations and the exact Phase 03.3 recovery baseline. It does not activate the
owner, publish owner content, or begin Phase 07.

## Implementation checklist

- [x] Keep all 67 requirement IDs and preserve the Phase 03.3 baseline.
- [x] Trace appearance, motion, page-override and portrait settings from the
      administrative control through validation and the runtime consumer.
- [x] Connect supported palette, typography, layout, shape, header/footer,
      internal-page, homepage ordering/visibility/featured and brand settings.
- [x] Connect supported motion and approved-derivative portrait settings
      without overriding visitor reduced motion or device limits.
- [x] Resolve page overrides by specificity and scope their output to the
      selected page, locale and theme.
- [x] Localize field and enum labels in maintained EN/AR/TR dictionaries.
- [x] Keep unsafe route visibility, unsupported portrait audiences and
      permanent deletion outside operational controls.
- [x] Add focused unit and browser regressions while retaining existing
      contrast and authorization assertions.
- [x] Add a protected saved-draft full-page preview for the supported Home and
      About consumers and an authenticated lifecycle exercise harness.
- [x] Run the authenticated lifecycle exercise and confirm synthetic cleanup.
- [x] Update the phase records and describe unverified owner-only workflows.
- [x] Complete the local repository quality gates and record their actual
      results; final code/docs publication and CI remain pending.

## Configuration fields

The existing recursive `StudioField` renders color, enum, boolean, range,
number, text and structured controls. Labels and enum values use maintained
English, Arabic and Turkish dictionaries; unknown technical fields receive a
localized generic label outside English rather than exposing their raw key.
Numeric range controls provide bounded `min`, `max` and `step` hints in
addition to server-side schema validation. Field and section reset controls
restore the approved baseline in the local draft.

Every editable field remains behind the existing verified owner, live-session,
active-membership and AAL2 checks. Save creates a validated private draft. The
component sample responds to unsaved local edits; saved Home/About drafts can
also open in a protected full-page preview that reads only the selected draft
revision. That route rechecks owner authorization, is private/no-store and
noindex, and reuses the public page components, shell, header, motion and footer.
It does not preview every public route or claim pixel-identical parity for every
viewport. Publish and restore continue through the existing explicit server
action and version transaction. The phase does not change authorization or
database contracts.

| Field paths                                                                                                                                                                                                                                     | Administrative control, localization and validation                                                                    | Draft, preview and publication                                                                                          | Actual runtime consumer and evidence/boundary                                                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schemaVersion`, `baseline`                                                                                                                                                                                                                     | Read-only technical values with localized labels; strict schema literals                                               | Included in a saved version; preview displays configuration status; published with the version                          | Validation/recovery identity only. Unit tests assert the approved baseline remains `phase-03.3`, schema version 1.                                                                                                                                                                                                                                      |
| `defaultTheme`                                                                                                                                                                                                                                  | Localized enum options for system/light/dark                                                                           | Draft preview has an independent light/dark selector; explicit publish required                                         | `DocumentShell` supplies the default theme preference; visitor theme preference continues to control the current document.                                                                                                                                                                                                                              |
| `palettes.light.*`, `palettes.dark.*` (`page`, `surface`, `surfaceAlt`, `card`, `heading`, `text`, `muted`, `border`, `divider`, `link`, `focus`, `primary`, `secondary`, `accent`, `action`, `actionText`, `effectPrimary`, `effectSecondary`) | Localized color fields; hex validation and schema contrast checks                                                      | Draft color changes render in the studio sample; save/publish remains versioned                                         | CSS variables feed page, cards, links, focus, action and decorative consumers. Unit tests cover safe variables and contrast; existing Chromium coverage checks button contrast during entrance/color transitions.                                                                                                                                       |
| `typography.ar/en/tr.heading`, `.body`                                                                                                                                                                                                          | Localized approved-family enum options; only script-approved local font identifiers validate                           | Preview applies the selected locale's heading/body family; publishing remains explicit                                  | `DocumentShell` and public typography tokens; local font faces cover Arabic and Latin Extended. No arbitrary font URL is accepted.                                                                                                                                                                                                                      |
| `typography.scale.baseSize`, `headingSize`, `ratio`, `bodyLineHeight`, `headingLineHeight`, `headingWeight`, `bodyWeight`, `letterSpacing`                                                                                                      | Localized bounded range/number controls; letter spacing and weight use safe numeric bounds                             | Preview applies base/heading sizing, line heights, weight and script-safe tracking                                      | Public CSS variables consume all supported scale values, including the ratio. Arabic keeps its font and line-height rules. Unit tests cover generated tokens; browser review remains limited to the suite's tested viewports.                                                                                                                           |
| `layout.contentWidth`, `readingWidth`, `gutter`, `sectionSpacing`, `sectionPadding`, `density`, `cardVariant`, `gridVariant`                                                                                                                    | Localized validated dimensions and enum controls; section resets restore baseline                                      | Draft sample updates dimensions/spacing; saved Home/About previews render the shared public components                  | `DocumentShell` and public layout/card/grid CSS consume the supported values. Page and reading widths, density, card and grid variants have public rules. The exact Phase 03.3 baseline retains zero extra section padding.                                                                                                                             |
| `shape.controlRadius`, `panelRadius`, `borderWidth`, `shadow`                                                                                                                                                                                   | Localized dimensions and shadow enum; bounded safe values                                                              | Draft sample reflects tokens; publish is a separate action                                                              | Global semantic CSS tokens and control/panel styles. Only named shadow presets are accepted.                                                                                                                                                                                                                                                            |
| `header.sticky`, `compact`, `showMotionControl`                                                                                                                                                                                                 | Localized boolean controls                                                                                             | Saved Home/About preview uses the shared configured header                                                              | `SiteHeader` and header CSS consume sticky/compact behavior and motion-control visibility. Public navigation and owner routes cannot be removed by appearance settings.                                                                                                                                                                                 |
| `footer.grouped`, `showTagline`                                                                                                                                                                                                                 | Localized boolean controls                                                                                             | Saved Home/About preview uses the shared configured footer                                                              | `SiteFooter`/global footer styles consume grouping and tagline visibility.                                                                                                                                                                                                                                                                              |
| `internalPages.compactHeader`, `breadcrumbs`, `readingRail`                                                                                                                                                                                     | Localized boolean controls                                                                                             | Saved About preview uses the shared internal-page shell and motion route                                                | Internal-page shell, `RouteMotion` breadcrumb rendering and reading-width layout consume these settings. Breadcrumbs use localized public route names.                                                                                                                                                                                                  |
| `home.sections[].key`, `.visible`, and array order                                                                                                                                                                                              | Section names and boolean controls are localized; duplicate/unknown sections are rejected                              | Component sample lists enabled sections; saved Home preview renders the configured public sections                      | Public homepage section rules consume visibility/order. The baseline contract orders education before projects; the local fixture has no education record, so Chromium verifies the present base-section sequence and EN/AR/TR direction while unit tests assert the configured baseline order. Hidden required routes and navigation are not affected. |
| `featured.projects[]`, `research[]`, `credentials[]`                                                                                                                                                                                            | Localized section labels; IDs are validated against the existing config contract; individual IDs can be reset          | Component sample omits records; saved Home preview uses the public-only reader with the draft's selected IDs            | Explicit IDs select and order public records; empty lists retain source defaults (local project flags and legacy local research/credential lists, or the published projection's `featured` flag). Draft preview never reads private or unpublished records.                                                                                             |
| `brand.wordmarkLight`, `wordmarkDark`, `monogram`, `favicon`, `socialImage`                                                                                                                                                                     | Localized control labels and approved-asset options; arbitrary paths/URLs are rejected                                 | Preview uses the selected approved mark where supported; metadata changes only after publish                            | Header/logo components use the approved wordmark/monogram; locale metadata consumes the allowlisted favicon and social-preview asset. Original or external assets are not accepted.                                                                                                                                                                     |
| `portrait.placement`, `appearance`, `mediaId`, `pages.home/about/professional/academic/card/cv`                                                                                                                                                 | Localized placement and audience labels; media selection is from approved derivatives; only Home/About are operational | Local draft preview uses the protected owner asset endpoint; save/publish/withdraw/restore use existing version actions | `PortraitStage`/published portrait support Home and About only. Unsupported professional, academic, card and CV selections are rejected and reserved for later authorized consumer phases. Hidden state and branded placeholder are supported.                                                                                                          |
| `portrait.crop.x/y/width/height`                                                                                                                                                                                                                | Localized bounded numeric controls; crop rectangle must remain valid                                                   | Draft preview uses the shared `PortraitStage`; published settings use the shared presentation contract                  | Approved derivative presentation only; the branded placeholder intentionally ignores photo crop.                                                                                                                                                                                                                                                        |
| `portrait.desktop/mobile.focalPoint.x/y`, `offset.x/y`, `scale`, `opacity`, `glow`                                                                                                                                                              | Localized range controls with bounded steps and server-side validation                                                 | Draft preview can switch desktop/mobile simulation; public CSS uses independent device settings                         | `PortraitStage` and its CSS consume the selected device placement. Mobile decorative motion/parallax remains disabled where required by the device policy.                                                                                                                                                                                              |
| `portrait.backgroundTreatment`, `backgroundRemoved`                                                                                                                                                                                             | Localized approved enum/boolean; no arbitrary image processing                                                         | Draft uses the selected approved derivative or branded placeholder; no original is exposed                              | Published derivative presentation applies supported background treatment. Actual background removal and asset processing are Phase 07, so `backgroundRemoved` is descriptive metadata and does not trigger processing.                                                                                                                                  |
| `portrait.effects.rings`, `binary`, `particles`, `parallax`, `entrance`                                                                                                                                                                         | Localized effect controls; values validate against the supported set                                                   | Portrait preview uses the shared stage and motion scene with a simulated device                                         | Stage/portrait components consume the supported effects. User reduced-motion and device budgets remain authoritative; unsupported audience consumers remain unavailable.                                                                                                                                                                                |
| `portrait.altText.en/ar/tr`                                                                                                                                                                                                                     | Separate manually authored localized text fields; derivative validation requires appropriate alt text                  | Preview selects the text for its chosen locale; publication remains explicit                                            | Public derivative output uses locale-specific alt text. The system does not translate editorial text or publish an actual owner photograph.                                                                                                                                                                                                             |
| `motion.preference`, `intensity`, `animationDuration`, `ambientIllumination`, `engineeringRings`, `backgroundGeometry`, `particles.enabled/maxCount`, `effects[]`                                                                               | Maintained EN/AR/TR labels and option labels; bounded ranges and effect allowlist                                      | Shared `EngineeringScene` renders the component sample and saved Home/About previews; save and publish are separate     | `appearanceMotion`, route presets and scene CSS/Canvas map supported values. Explicit `+effect`/`!effect` overrides control individual effects. Visitor OS reduced motion, lifecycle suspension, data saver and responsive particle budgets take precedence.                                                                                            |
| `pageOverrides[].page/locale/theme/palette/layout/visible`                                                                                                                                                                                      | Localized selector labels; unique scoped selectors and validated tokens/layouts; `visible:false` is rejected           | Component sample and saved Home/About preview can select page, locale and theme; explicit publication required          | `DocumentShell` emits only differences from global values, ordered from broad to most-specific match, and scopes rules to the corresponding public page/locale/theme. Route visibility has no safe semantics and is not exposed as an operational setting.                                                                                              |

## Authenticated lifecycle verification status

`scripts/admin-browser-exercise.mjs` now includes synthetic AAL2 UI steps for a
saved Appearance draft, anonymous preview denial, private Home/About and Arabic
preview rendering, unpublished-draft isolation, publish, page/locale/theme
override behavior, reduced-motion enforcement, Home/About portrait placement,
restore of the prior live revision and restoration of the Phase 03.3 baseline.
Conditional before/after screenshots use the existing masked local evidence
path. The harness registers generated revision IDs and its local-only cleanup
restores the pre-test live pointer and removes revisions created by the
synthetic owner.

The exercise passed against the reused, isolated native Supabase runtime with a
synthetic Auth identity and a live AAL2 session. It opened the actual
Appearance and Portrait Studios, verified private Home/About and Arabic draft
previews and public draft isolation, published an appearance draft, exercised
page/locale/theme overrides and reduced-motion behavior, restored the previous
revision, and restored the Phase 03.3 baseline. The Portrait Studio UI
published and restored the supported Home/About branded placeholder; it did
not upload or publish a synthetic approved derivative through the UI.

`npm run db:integration` separately passed all 24 migrations and the native
database/security lifecycle, including approved portrait-derivative delivery,
private-original denial and cleanup. After the authenticated run, a direct
read-only cleanup check found zero synthetic owner Auth users, unrelated test
users, owner accounts or browser-test content. It also confirmed that the
published revision and publisher references remain valid. No hosted Supabase
operation or migration was performed.

Local verification passed lint, typecheck, 71 unit tests, `db:types`,
`db:verify`, `db:verify:admin`, formatting, production build, both HTTP smoke
modes, Chromium (32 passed; one opt-in motion recording skipped), and
`npm audit --audit-level=high` (zero vulnerabilities). The final staged and
full-history security scans passed against the isolated publication metadata.
Six implementation increments through `06337850ffc3418f66fd8a70619759cf0abaf30a`
and documentation closeout `d129ccac03af0461ffdc23140a71136ec995ea94` have
successful Quality workflows, including
[48346129234](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48346129234)
and [48347759303](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48347759303).
Final status commits `d824155a3a2c7efcb94586cc481e6668456b7cb1` and
`5d6d73b3d325359669fdd830005ef3340e8d4323` were pushed together; the tested
tip passed [48349639994](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48349639994).
The isolated publication worktree matched `origin/main` and was clean after
that push.

## Preview and publication guarantees

- Public reads consume only the published appearance row when the explicitly
  configured Supabase public-content provider is active. The default local
  preview continues to use the exact Phase 03.3 source baseline.
- Studio draft state is private and is not returned by public readers. Unsaved
  state remains in the component sample; the saved-draft route reuses the
  shared Home/About components, shell, header, motion and footer. It is
  limited to those routes and is representative rather than pixel-identical
  for every public route and viewport. The route remains owner/AAL2-gated and
  private/no-store/noindex; no public route exposes saved drafts.
- Existing publish/restore transactions and authorization boundaries are
  unchanged. The synthetic authenticated lifecycle passed on the isolated
  native service; real owner activation and owner-authored editorial
  publication were not performed.
- `npm test` unit coverage protects baseline validation, contrast, safe CSS,
  page/locale/theme specificity, effect overrides and portrait page
  availability. Public Chromium verifies locale shells, homepage section
  sequence, reduced-motion behavior and anonymous preview denial. The
  authenticated browser exercise separately verifies draft isolation,
  publication/restoration and preview access under AAL2.

## Deletion and deferred dependencies

Reversible archive, publication withdrawal and version restoration remain the
default removal workflow. ADM-02 permanent deletion is not available in the
current UI. Safe permanent deletion requires dependency inspection, fresh
owner assurance, deliberate confirmation, transactional audit and
reference-safe cleanup for private originals and published derivatives. The
asset lifecycle and processing boundary is Phase 07; no unsafe cascading
deletion or owner-data deletion is introduced here.

Professional, academic, business-card and CV portrait consumers, private
original upload/processing/delivery, and permanent asset cleanup remain future
phase work. The real owner identity, recovery channel and TOTP enrollment
remain owner-assisted. No database migration or hosted Supabase operation was
performed for Phase 06.1.

## Acceptance evidence

Record command results, exact test counts, skipped checks, screenshots,
security scans and blockers in [HANDOFF.md](../HANDOFF.md) and
[PROGRESS.md](../PROGRESS.md). Do not treat stored fields or visible controls
as evidence that a runtime consumer works.

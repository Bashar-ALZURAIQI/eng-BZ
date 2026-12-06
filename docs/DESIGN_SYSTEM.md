# Design system

Use the exact wordmark `eng.BZ`. Colors are ink `#080D18`, navy `#14243D`, cyan `#00D9FF`, gold `#D4AF37`, and paper `#F5F7FA`. Reserve gold for refined accents, focus and honors. Keep motion and light treatments subdued. Phase 00 tokens live in `src/app/tokens.css`. Phase 01 defines reusable SVG assets for the horizontal logo, compact monogram, light and dark logo, favicon and app icon, plus a social preview.

## Tokens and themes

`src/app/tokens.css` holds the brand palette, semantic light and dark pairs, type scale, spacing, radii, shadows and motion durations. Semantic colors use `light-dark()` so one token set serves the dark, light and system preferences. The global theme bootstrap in `src/lib/theme.ts` applies the persisted preference before paint, and `ThemeSelect` keeps the select, document attribute and storage synchronized. System mode follows the operating-system preference.

## Typography

The Phase 03.2 owner-approved pairing replaces the Phase 01 faces on public routes:

- Arabic headings: Cairo.
- Arabic body and interface: Tajawal.
- English and Turkish headings: Space Grotesk.
- English and Turkish body and interface: Plus Jakarta Sans.
- Source code, binary fragments and technical data: a local monospace stack.

Semantic tokens in `src/app/tokens.css` separate heading, body, display, page, section, card, support, navigation, button, caption, metadata and rich-content roles. The Arabic document switches the heading and body families, increases display and body line height, and uses natural tracking and case. `src/app/public-fonts.css` declares local WOFF2 subsets with script ranges and swap behavior. Latin Extended supports Turkish. The alternate-script language labels use the system font to keep public downloads scoped to the current locale. The historic comparison continues to load its own candidates in development. A future appearance editor can select approved family identifiers and semantic size settings through validated configuration.

## Components

`src/components/ui.tsx` exposes containers, headings, sections, surfaces, buttons, action and text links, cards, timeline items, tags, status indicators, social links, navigation, disclosure menus, state panels, the future admin shell and data tables. `src/components/fields.tsx` covers labels, text inputs, selects, textareas, checkboxes, radios and switches. `src/components/overlays.tsx` provides the native dialog and toast patterns, including focus return. Component styles live in `src/app/ui.css`; route composition lives in `src/app/home.css`.

## Development showcase

The `/[locale]/design` route renders the complete component and token inventory, including dark and light panels, Latin and Arabic specimens, fields, overlays and the portrait stage. It exists only while `NODE_ENV` is not `production`, returns 404 in production and accepts the English locale only. It is a development artifact, not a public destination, and remains unlinked from navigation.

## Portrait presentation

The Signature Portrait Experience uses the original branded engineering emblem. A separate backplane handles the ring, halo, binary, particles and optional parallax. The cyan accents and bottom blend keep the foreground visually separate. Motion settings leave a readable static stage. The foreground supports transparent PNG/WebP or JPEG, focal point, scale and independent mobile and desktop placement. Use descriptive localized alt text for an informative image and decorative semantics for the placeholder. Approved derivative optimization and representative crop review follow with the actual portrait.

`src/lib/portrait.ts` defines page visibility, desktop and mobile placement, effect toggles, and a discriminated public input. Pages stay hidden unless explicitly enabled. A later server adapter will validate ranges and accept only the approved derivative. The Portrait Studio workflow is in [content management](CONTENT_MANAGEMENT.md).

Layered motion follows the existing semantic cyan and gold accents, leaves body text surfaces and the focus outline stable, and uses a fixed region that fades into the page. Arabic anchors decorative geometry in the opposite direction and keeps code fragments LTR. [Motion configuration and page treatments](MOTION_SYSTEM.md).

## Phase 03.1 design review

The development-only route `/[locale]/design-review` compares three complete homepage directions with identical synthetic records, both themes and locale switching:

- **A — Premium editorial engineering.** Paper-like ground, asymmetric hero, controlled display scale, numbered sections and restrained gold accents.
- **B — Cinematic technical identity.** Dark stage, blueprint geometry, technical metadata and high-contrast panels; cyan leads and gold stays rare.
- **C — Modern professional minimalism.** Compact airy layout, moderate type scale, simple rules and one professional accent.

The same route includes a browser-rendered typography comparison. Arabic candidates are IBM Plex Sans Arabic (the Phase 03.1 baseline), Cairo, Tajawal, Noto Sans Arabic and Alexandria. Latin candidates are Manrope (the baseline), Plus Jakarta Sans, Inter and Space Grotesk. Fontsource `5.3.0` serves the local assets with their SIL Open Font License 1.1 notices. The specimens use identical English, Arabic and Turkish content to expose joining, line height and diacritics.

Arabic never inherits Latin tracking or uppercase transforms. Display sizes, line height, reading width and spacing are tuned separately per script, and the review captures EN/AR/TR at 320, 390, 768, 1024, 1440 and 1920 px in both themes. Synthetic records stay inside `src/lib/design-review/`; the route is noindex, absent from public navigation and returns 404 outside development.

## Phase 03.2 approved signature hybrid

The owner reviewed the Phase 03.1 concepts and approved a **MIX — Signature Hybrid Design**:

- **Concept B, cinematic technical identity, leads the homepage.** The scene lives inside a navy or paper stage with controlled cyan light, engineering geometry and a portrait backplane. The full name wraps naturally and the professional title and university precede the calls to action.
- **Concept A, premium editorial engineering, governs content.** Numbered section rules, asymmetric reading grids, generous whitespace and restrained gold accents organize long-form and academic material.
- **Concept C, modern professional minimalism, governs clarity.** Compact navigation, restrained surfaces, honest empty states and straightforward internal-page composition keep the system usable.

The approved direction and font families are recorded. The final visual decision belongs to the owner after review of the implemented public routes.

## Phase 03.3 adaptive composition

The public shell caps at 1,328 CSS px with a 1,200 px inner reading rail. Shared section gaps scale from 32 to 64 px and related content gaps from 16 to 24 px. Readable text widths, logical inline properties and fluid heading sizes keep hierarchy consistent across the seven site groups. The homepage name can reach 64 px on wider screens and internal H1 headings can reach 44 px. Arabic uses its own line height and shaping. The four approved typefaces remain self-hosted.

The two-column homepage balances the short professional introduction with the existing technical portrait stage. The content side appears first at mobile widths. Arabic places the text at inline start and the portrait at inline end. The portrait backplane retains rings and ambient cyan, with mobile sizing and separate foreground position controls ready for an approved derivative.

The sticky desktop header groups seven links, compact language codes, theme and motion controls. Accessible language names begin with the visible code and include the native name. Narrow widths have disclosures with visible focus. The footer aligns each localized wordmark and description as a unit, with the original vector kept in its own direction.

Use sections for shared meaning and cards for record summaries. Let content determine the height. Home combines biography and education, then conditionally shows featured projects, skills, research, credentials and Journey. Dedicated routes group records by the page's purpose and show a short, useful state when empty. `/[locale]/design-layout` exercises the same templates on fictional records during development.

## Phase 03.3 acceptance and Phase 04 baseline

The owner accepted the Phase 03.3 public design on 2026-12-06 and authorized Phase 04. The accepted Signature Hybrid, self-hosted font families, palette, responsive composition, motion preferences, portrait fallback and all seven public groups become the default and recovery baseline. Phase 04 changes data infrastructure and the compact theme control, not the approved visual hierarchy.

The shared header replaces the full-text theme selector with a compact icon disclosure: sun for light, moon for dark and monitor for system. The menu keeps localized names, current-selection state, persistence, system preference, keyboard access and the existing header composition. The three visible language codes remain unchanged.

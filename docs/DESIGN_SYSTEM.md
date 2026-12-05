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

Semantic tokens in `src/app/tokens.css` separate heading, body, display, page, section, card, support, navigation, button, caption and metadata roles. `--font-heading` and `--font-body` switch to the Arabic stacks under `[lang="ar"]`, so one component tree serves every locale without duplicating layout. Arabic also overrides display line height and removes Latin tracking and uppercase transforms. Manrope and IBM Plex Sans Arabic remain installed only for the development typography comparison and future configurable appearance settings; ordinary public routes load Cairo, Tajawal, Space Grotesk and Plus Jakarta Sans from local Fontsource assets. No third-party font request is made. Check Arabic shaping, Turkish diacritics, keyboard focus, color contrast and wrapping at every supported width.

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

The same route includes a browser-rendered typography comparison. Arabic candidates are IBM Plex Sans Arabic (current), Cairo, Tajawal, Noto Sans Arabic and Alexandria; Latin candidates are Manrope (current), Plus Jakarta Sans, Inter and Space Grotesk. All candidates are installed locally through Fontsource at `5.3.0`, so no third-party font request is made. The specimens use identical English, Arabic and Turkish content to expose joining behaviour, line height, counters and diacritics.

Arabic never inherits Latin tracking or uppercase transforms. Display sizes, line height, reading width and spacing are tuned separately per script, and the review captures EN/AR/TR at 320, 390, 768, 1024, 1440 and 1920 px in both themes. Synthetic records stay inside `src/lib/design-review/`; the route is noindex, absent from public navigation and returns 404 outside development.

## Phase 03.2 approved signature hybrid

The owner reviewed the Phase 03.1 concepts and approved a **MIX — Signature Hybrid Design**:

- **Concept B, cinematic technical identity, leads the homepage.** The hero is a contained navy stage with controlled cyan light, engineering grid, portrait scenery and technical metadata.
- **Concept A, premium editorial engineering, governs content.** Numbered section rules, asymmetric reading grids, generous whitespace and restrained gold accents organize long-form and academic material.
- **Concept C, modern professional minimalism, governs clarity.** Compact navigation, restrained surfaces, honest empty states and straightforward internal-page composition keep the system usable.

The three concepts are combined into one system rather than concatenated. The approved direction and font families are recorded, the public implementation is verified technically, and final owner visual acceptance remains pending until the owner reviews the real public routes.

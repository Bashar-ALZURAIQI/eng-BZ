# Design system

Use the exact wordmark `eng.BZ`. Colors are ink `#080D18`, navy `#14243D`, cyan `#00D9FF`, gold `#D4AF37`, and paper `#F5F7FA`. Reserve gold for refined accents, focus and honors. Keep motion and light treatments subdued. Phase 00 tokens live in `src/app/globals.css`. Phase 01 defines reusable SVG assets for the horizontal logo, compact monogram, light and dark logo, favicon and app icon, plus a social preview.

Use a readable multilingual sans stack with a suitable monospace accent. Check Arabic shaping and true RTL, Turkish glyphs, keyboard focus, color contrast and wrapping on small screen widths. Prefer logical CSS dimensions and spacing.

The Signature Portrait Experience starts with a static branded engineering emblem. Approved derivatives support transparent PNG/WebP or JPEG, optimized delivery, safe crop and focal point, scale, and mobile and desktop placement. Keep overlays behind the subject and preserve natural appearance. Pair cinematic entrance, cyan edge light, rings, binary and code layers, particles, depth and bottom blending with an accessible static alternative. Use descriptive localized alt text for an informative image and decorative semantics for the placeholder.

`src/lib/portrait.ts` defines page visibility, desktop/mobile placement, effect toggles, and a discriminated public input. A later server adapter will validate ranges and accept only the approved derivative. The Portrait Studio workflow is in [content management](CONTENT_MANAGEMENT.md).

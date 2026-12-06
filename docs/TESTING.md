# Testing

Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run build`, `npm run test:smoke`, and `npm run test:smoke -- --dev`. Smoke checks start a loopback server, verify redirection, localized output and RTL, live navigation anchors, preview indexing policy, brand icons, social preview, absent private or future routes, and the development-only design showcase. Run `npm audit --audit-level=high` and Git index/history scanning before publication. See [PROGRESS.md](../PROGRESS.md) for executed checks.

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

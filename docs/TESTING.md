# Testing

Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run build`, `npm run test:smoke`, and `npm run test:smoke -- --dev`. Smoke checks start a loopback server, verify redirection, localized output and RTL, live navigation anchors, preview indexing policy, brand icons, social preview, absent private or future routes, and the development-only design showcase. Run `npm audit --audit-level=high` and Git index/history scanning before publication. See [PROGRESS.md](../PROGRESS.md) for executed checks.

When the local development preview already runs on port 3000, use `npm run test:smoke -- --dev --reuse` to leave that server running. CI starts its own isolated loopback servers sequentially.

The unit suite also guards the approved brand palette, semantic contrast in both themes, locale message completeness and portrait page visibility. Contrast calculations follow the WCAG relative-luminance formula; body copy targets 4.5:1 and non-text boundaries target 3:1.

Install Chromium with `npm exec -- playwright install chromium` and run `npm run test:browser`. The Phase 02 suite checks all seven navigation groups at two viewport widths in EN, AR and TR, current link state, keyboard navigation, canonical and alternate metadata, themed accessibility samples and the synthetic project, skill and timeline workflows. Screenshots stay in the ignored `test-results/phase02-evidence` directory. The axe runs cover targeted WCAG rules and do not establish full conformance. See the [Playwright accessibility testing guide](https://playwright.dev/docs/accessibility-testing).

Expand browser coverage for reduced motion, cache policy, input validation and negative authorization as those surfaces arrive. Exercise backup and restore and multilingual PDF exports. Use synthetic values and report actual outcomes and environment.

Phase 01 manual browser checks cover desktop, tablet and mobile widths from 320 CSS pixels, English, Arabic RTL and Turkish, dark, light and system themes after reload, disclosure navigation, dialog and toast focus behavior, and Lighthouse accessibility, best-practices and SEO audits on the English, Arabic and showcase routes.

Review WCAG 2.2 AA, Core Web Vitals, responsive mobile/tablet/desktop, rendering and layout shifts. Target Lighthouse performance 90+ when practical, accessibility 95+, and SEO 95+. Resolve severe security findings and verify unauthorized private access fails before production.

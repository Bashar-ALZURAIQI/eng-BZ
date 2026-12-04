# Testing

Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run build`, `npm run test:smoke`, and `npm run test:smoke -- --dev`. Smoke checks start a loopback server, verify redirection, localized output and RTL, live navigation anchors, preview indexing policy, and absent private or future routes. Run `npm audit --audit-level=high` and Git index/history scanning before publication. See [PROGRESS.md](../PROGRESS.md) for executed checks.

Add Playwright as interactive surfaces arrive. Cover breakpoints, keyboard travel, visible focus, RTL, reduced motion, browser caching, validation and negative authorization for routes, data and storage. Exercise backup and restore and multilingual PDF exports. Use synthetic values and report actual outcomes and environment.

Review WCAG 2.2 AA, Core Web Vitals, responsive mobile/tablet/desktop, rendering and layout shifts. Target Lighthouse performance 90+ when practical, accessibility 95+, and SEO 95+. Resolve severe security findings and verify unauthorized private access fails before production.

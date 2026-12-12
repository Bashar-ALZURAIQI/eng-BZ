# Deployment

## CV PDF runtime

Phase 08 PDF generation needs a Node.js server process with the pinned
Playwright Chromium executable, its system libraries, and readable Inter and
Cairo font package assets. Keep the browser revision aligned with the lockfile
and test actual A4 export in the candidate runtime. The renderer uses an
isolated browser context with JavaScript disabled and network requests blocked.
The existing Vault processing secret is required to register private exports
in Supabase. The optional wording model requires an independently configured
offline loopback service. [CV Studio](CV_STUDIO.md).

The Phase 00 deliverable is the local preview and public GitHub source under `Bashar-ALZURAIQI/eng-BZ` on `main`. GitHub Actions verifies source quality. Preview pages use noindex until explicitly released.

For Phase 14, verify a Node-compatible Next.js runtime for the owner proxy and server actions, an exact `ENG_BZ_AUTH_ORIGIN`, unmodified `Set-Cookie` headers, and shared-cache bypass for `/api/owner/*` and each localized `/owner` route. Keep `ENG_BZ_AUTH_LOCAL` off in every hosted runtime. Rehearse sign-in, refresh, TOTP, private responses, HSTS and ingress throttling on the selected provider before changing public DNS. Callback URLs require separate validation if any email-based recovery flow is added. [Owner runtime contract](OWNER_AUTH.md#runtime-and-sessions).

Vercel is the proposed Phase 14 deployment candidate. No provider is selected in Phase 04. Keep production, preview and development configuration distinct, use environment-scoped server credentials, and verify isolation before each migration. The domain is configurable. `eng.basharalzuraiqi.com` is a proposal requiring owner approval and domain control verification.

## Phase 14 hosting evaluation

Phase 14 compares at least Vercel, Render and Cloudflare Workers on one scorecard, using measured evidence rather than marketing claims. The application must remain portable: standard Next.js output, environment-based configuration, provider-neutral DNS and PostgreSQL/Storage boundaries, and no hard-coded provider APIs.

| Criterion            | What to measure                                                                                                                                  | Required evidence                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| Türkiye connectivity | DNS, TCP/TLS, TTFB and full-page time from Istanbul and Ankara across at least two ISPs, on IPv4 and IPv6, mobile and desktop, peak and off-peak | Repeated raw traces with median and slowest samples  |
| Cold starts          | HTML, RSC, route-handler and image-optimization latency after idle, including free-tier behavior and expected traffic frequency                  | p50, p95 and worst case for each runtime             |
| Uptime and support   | Published SLA, status-page history, incident communication and support response                                                                  | Contract terms and a 12-month status review          |
| Domain portability   | Apex and `www` custom domains, DNSSEC, CAA, TLS, redirects, canonical URLs and DNS-provider independence                                         | Migration rehearsal and a DNS rollback plan          |
| Rollback             | Immutable builds, one-step application rollback, preview/production parity and recovery from a failed database migration                         | Tested build rollback and failed-migration rehearsal |
| Outage availability  | Behavior when the provider, Supabase, Auth or Storage is unavailable, including cached/static fallback or a maintenance page                     | Documented degraded modes and tested failover        |
| Backup and recovery  | PostgreSQL PITR/backups, Storage object recovery, export path, RPO/RTO and restore into an isolated environment                                  | Timed restore drill with verified data               |
| Cost and limits      | Free-tier limits, function duration, bandwidth, image optimization, build minutes and paid thresholds                                            | Owner-approved budget before selection               |

Vercel is the current proposal because it matches Next.js deployment, but it is not selected. Render and Cloudflare Workers must be evaluated on the same scorecard, including Next.js runtime or adapter constraints. The final choice requires owner approval, domain-control verification and an explicit rollback and recovery plan. Deployment, indexing and provider selection remain outside Phase 04.

Before indexing, review canonical URLs, localized descriptions and hreflang, public-only sitemap and robots, Person/ProfilePage structured data, Open Graph metadata and images, semantic HTML, accessible navigation, alt text and performance. Configure Search Console, consent-aware analytics and privacy notices when approved. Rankings and indexing timelines are outside the release guarantee.

PWA installation is optional and only reviewed public assets can be cached offline. Admin routes, restricted files and responses, and private data use explicit cache exclusions.

# Deployment

The Phase 00 deliverable is the local preview and public GitHub source under `Bashar-ALZURAIQI/eng-BZ` on `main`. GitHub Actions verifies source quality. Preview pages use noindex until explicitly released.

Vercel is the proposed Phase 14 deployment target. Keep production, preview and development configuration distinct, use environment-scoped server credentials, and verify isolation before each migration. The domain is configurable. `eng.basharalzuraiqi.com` is a proposal requiring owner approval and domain control verification.

Before indexing, review canonical URLs, localized descriptions and hreflang, public-only sitemap and robots, Person/ProfilePage structured data, Open Graph metadata and images, semantic HTML, accessible navigation, alt text and performance. Configure Search Console, consent-aware analytics and privacy notices when approved. Rankings and indexing timelines are outside the release guarantee.

PWA installation is optional and only reviewed public assets can be cached offline. Admin routes, restricted files and responses, and private data use explicit cache exclusions.

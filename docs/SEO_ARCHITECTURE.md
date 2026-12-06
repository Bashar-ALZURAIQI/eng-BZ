# SEO and Google Search visibility architecture

This document defines the Phase 04 technical SEO foundation, the future SEO Studio data contracts, and the strict privacy and release gates governing public search discovery for **eng.BZ** (**Bashar Alzuraiqi — بشار الزريقي**).

## Identity and multilingual discovery policy

- Canonical professional identity: **Bashar Alzuraiqi** (EN/TR) and **بشار الزريقي** (AR), `Computer Engineering Student` (`طالب هندسة حاسوب` / `Bilgisayar Mühendisliği Öğrencisi`) at **Atatürk University** (`جامعة أتاتورك` / `Atatürk Üniversitesi`).
- Approved identity spelling variants in `src/lib/seo/default-seo.json` cover English, Arabic, and Turkish combinations without fabricated affiliations, graduated engineer claims, keyword stuffing, hidden text, or deceptive structured data.
- Verified `sameAs` links are limited to approved public profiles (`https://github.com/Bashar-ALZURAIQI`, `https://www.linkedin.com/in/bashar-alzuraiqi/`).
- Every public route emits localized titles, localized meta descriptions, canonical URLs, and reciprocal `hreflang` alternates (`en`, `ar`, `tr`, and `x-default` -> `/en...`) via `src/lib/content/metadata.ts`.

## Non-indexable Phase 04 baseline

Development, preview, staging, and unverified domains MUST remain strictly non-indexable:

- `src/lib/seo/seo.ts` enforces a double-lock `isIndexingEnabled()` check requiring `allowIndexing: true`, `environment: "production"`, a non-placeholder `verifiedDomain`, `NODE_ENV === "production"`, and `ENG_BZ_ALLOW_INDEXING === "true"`.
- `src/app/robots.ts` returns `Disallow: /` whenever `isIndexingEnabled()` is false.
- `src/app/sitemap.ts` returns an empty sitemap when indexing is disabled, and when enabled emits only approved, published, public-visibility routes via `buildPublicSitemapEntries()`, excluding `/admin`, `/api`, `/design*`, drafts, private documents, and restricted links.
- The proposed domain `eng.basharalzuraiqi.com` is NOT hardcoded anywhere and remains unverified pending owner domain verification in Phase 14.

## Structured data and XSS safety

`src/lib/seo/structured-data.ts` constructs JSON-LD payloads for:

- `WebSite`
- `Person` and `ProfilePage` (rendered on `[locale]/page.tsx`)
- `BreadcrumbList`
- `Article` (explicitly rejects unpublished or non-public items)

`serializeJsonLd()` escapes `<`, `>`, `&`, `\u2028`, and `\u2029` so untrusted text can never break out of `<script type="application/ld+json">`.

## Future SEO Studio data model

The Phase 04 database schema (`20261206091300_site_settings_seo_and_portrait.sql`) prepares:

- `app.seo_revision` and `app.seo_publication` for versioned draft/publish/rollback/restore lifecycle with audit logging.
- `app.seo_page_override` enforcing `origin = 'owner_manual'` across `en`, `ar`, and `tr`.
- `app.seo_redirect` for slug-change `301`/`308` redirects, automatically hiding any redirect linked to an unpublished or private `content_item`.
- Deleting a content item removes its attached redirects. Published SEO revisions and page overrides are immutable through ordinary owner edits. Publishing a draft through the audited function moves the live pointer.
- `public.public_sitemap_entries` exposing only `published`, `public_view_only`/`public_download` items with all three approved manual locale revisions.

SEO toggles and overrides can never expose `PRIVATE`, `RESTRICTED`, `draft`, or `archived` content.

## Mandatory future production release gates (Phase 12–14)

Production indexing and deployment require explicit owner authorization and completion of:

1. Verified production domain ownership and HTTPS enforcement.
2. Google Search Console and Bing Webmaster Tools ownership verification.
3. Live canonical, reciprocal `hreflang` (`en`/`ar`/`tr`/`x-default`), `robots.txt`, dynamic `sitemap.xml`, and rich-result structured-data validation.
4. OWASP security review, Supabase security advisors, verified backup restoration, and public/private cache isolation checks.

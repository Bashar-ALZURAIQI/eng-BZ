# Publication and privacy

Portfolio audience selection cannot grant content or Storage visibility. The public CV control requires an exact eligible attachment on the selected canonical profile and loses access when the attachment or owning revision is withdrawn. Generated private CV exports remain under CV Studio's authenticated and scoped recipient grants. Public Journey location uses the separately approved city or region, and Gallery suppresses legacy locations.

Store publication state and visibility separately. A public response requires a published, owner-approved record, the permitted operation for its visibility, and a sanitized projection. Drafts and sensitive originals default to private. Apply the same rule to documents, CVs, credentials, portraits, gallery, research and project attachments.

| Access mode        | View                                           | Download                                                                         |
| ------------------ | ---------------------------------------------- | -------------------------------------------------------------------------------- |
| `PRIVATE`          | Authenticated owner                            | Owner after authorization                                                        |
| `RESTRICTED`       | Authorized owner or valid share grant          | Explicit share permission and a short-lived delivery URL                         |
| `PUBLIC_VIEW_ONLY` | Approved public preview or redacted derivative | Original remains private. Visitors can still save or capture what they can view. |
| `PUBLIC_DOWNLOAD`  | Approved public rendition                      | Explicitly approved file only                                                    |

Use cryptographically random share tokens and store hashes. Check expiry, revocation, optional recipient and use count atomically. Log redemption with minimal data and issue short-lived scoped file delivery. Revocation prevents future delivery. Previously downloaded copies remain with recipients.

Enforce policy on the server and at database and storage boundaries. Private data must be excluded from HTML, RSC payloads, API responses, direct object access, metadata, public search and sitemap, AI retrieval, analytics, error output, logs, browser and PWA caches, and Git. Protected responses use no-store semantics and access is exercised with negative tests.

An active owner with AAL2 and a live session is required for owner-only private records, publication and Storage operations. Shared cache bypass applies to owner routes and the status API. The owner sees the QR image and manual setup key only during a private enrollment response. These transient credentials belong in no screenshot, log, audit record, persistent browser store or shared cache. Public pages retain anonymous access and the existing derivative and publication rules. [Owner authentication](OWNER_AUTH.md).

Original portrait uploads, transparent source variants and CV originals remain in private storage. Serve only derivatives approved for a given page or audience. Strip metadata where appropriate and never expose original paths in public configuration.

## Phase 04 policy evidence

The local schema implements the four visibility modes as an `app.visibility` enum independent of publication status. Public views require a published item, a matching publication revision and a complete owner-manual translation with an approved revision review.

- Anonymous readers receive no grant on owner accounts, reviews, share links, share redemptions, contact messages, backups or audit events.
- Approved public media rows expose dimensions and a checksum but never the bucket or object path. `public_documents` omits storage paths.
- All five storage buckets are private. Anonymous object reads require an approved `PUBLIC_VIEW_ONLY` or `PUBLIC_DOWNLOAD` media row whose bucket and path match an object in `eng-bz-public-media`.
- Share tokens are stored as SHA-256 hashes with expiry, revocation and redemption limits. No plaintext token column exists. `app.redeem_share_link()` validates expiry, revocation, and redemption count atomically and logs each redemption; it is revoked from `PUBLIC`, `anon`, and `authenticated`.
- Appearance drafts, SEO drafts, portrait drafts/withdrawals, content drafts, non-public site settings, and unpublished items fail anonymous and non-owner RLS policies.

Phase 04 recovery constrains original media to non-public visibility and requires a live published portrait binding for public reads of a portrait derivative. Storage uses the approved media row at read time, and its public policy is limited to authenticated-object read and metadata operations used by the publishable client. A visitor cannot list the bucket or ask Storage to sign a URL under that policy. Restricted-share redemption requires both the document and its approved asset to be restricted. Scope that operation to a trusted server path.

Revoking a share or withdrawing media blocks new authorized access at the database policy. A signed URL already issued can remain valid at the origin until its expiry. Browser and CDN cache lifetime can extend delivery beyond a policy change and can differ from token lifetime. Confirm this behavior on the dedicated project's Storage service with synthetic data and a short expiry. [Supabase signed URLs](https://supabase.com/docs/guides/storage/serving/downloads#revoke-signed-urls) · [Supabase CDN caching](https://supabase.com/docs/guides/storage/cdn/smart-cdn).

- Public HTTP responses set `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`, and disable `X-Powered-By`.
- Note on external caches and residual downloads: withdrawing content removes it immediately from PostgreSQL public projections, `storage.objects` policies, and application sitemaps/SEO, but previously downloaded copies by third parties or external caches cannot be recalled.

These claims are proven locally in `npm run db:verify` and `npm run db:integration`, and verified against the hosted `eng-bz-platform` project in the synthetic exercise (`npm run db:hosted -- --exercise`) alongside `npm run test:smoke`. Hosted Storage probes confirmed that withdrawing a published portrait derivative immediately denies fresh anonymous downloads and direct authenticated object requests (`400`), while a pre-issued 10-second signed URL remained valid until expiry (`200`, `cache-control: private, max-age=0, must-revalidate`, `cf-cache-status: HIT`) and a 4-second signed URL returned `400` after expiry. Production HTTPS/HSTS, CSP nonces, rate limiting, WAF controls, and full Phase 05 MFA/session enforcement remain scheduled for their respective future phases.

## Phase 10 integration boundaries

The public contact form writes through time-bound server attestation. Rate control retains keyed sender and duplicate identifiers. Inquiry and reply text are private and omitted from audit payloads, notification content, public search and shared caches. The protected inbox depends on active-owner authorization, a live session and AAL2. Delivery outcomes are bound to the exact attempt and authenticated by the server.

GitHub metadata is fetched from approved fixed public endpoints as inert evidence. The staging and review history is private. Public project links are derived from owner-approved evidence, live editorial publication and eligible repository status with a freshness ceiling. Scheduled synchronization has staging authority only. The public digital card exposes explicitly selected fields from the live revision. The QR and vCard routes use the same revision. Portrait delivery requires the approved derivative and its live audience.

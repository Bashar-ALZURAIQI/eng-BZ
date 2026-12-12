# Phase 07 — Private Vault, secure assets and controlled sharing

Status: implementation baseline. The owner accepted Phase 06.1 and authorized
Phase 07. This document is the Phase 07.01 architecture and threat model, updated
with the verified 07.02 upload pipeline and 07.03 review interface. It reuses the
Phase 04–06.1 database, Storage, authorization and Admin Command Center
contracts; it does not introduce a second media or document system.

Related requirements: VAULT-01, VAULT-02, PRIV-01, PRIV-02, POR-04, POR-05,
POR-06, ADM-02, AUTH-01, SEC-03, PUB-04. All 67 requirement IDs remain in
[the traceability matrix](REQUIREMENTS_TRACEABILITY.md).

## 1. Scope

Phase 07 delivers:

1. An owner-only upload pipeline for PDF, JPEG, PNG and WebP files with
   server-side validation, opaque object names, SHA-256 checksums and
   quarantine-by-default.
2. A localized private Vault in the existing owner workspace (list, search,
   filters, categories, sorting, pagination, upload, metadata rename, details,
   preview, authorized download, archive, restore and activity).
3. Server-side image derivatives for approved public rendering, integrated
   with the existing Portrait Studio. Originals remain private and are never
   overwritten.
4. Attachment workflows that connect Vault assets to existing content kinds
   and preserve revision history.
5. Restricted sharing over the existing `share_link` / `share_redemption`
   contracts and `app.redeem_share_link` function, with hashed random tokens,
   expiry, revocation, optional redemption limits and short-lived delivery.
6. Dependency-safe archive, restore and permanent deletion, owner-only storage
   statistics and synthetic end-to-end verification.

Out of scope: Phase 08 CV generation/templates, deployment, indexing, public
registration, real owner activation, real owner documents and portrait, paid
services, and any access to Union resources. No Phase 08 work begins here.

## 2. Existing contracts reused

| Area               | Existing contract                                                                              | Phase 07 use                                                                                      |
| ------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Media metadata     | `app.media_asset`, `app.media_translation`                                                     | Originals and derivatives, alt text/captions, checksum, size, dimensions, visibility and approval |
| Content attachment | `app.content_media` (`cover`, `gallery`, `diagram`, `attachment`, `portrait`)                  | Canonical relationships to content records; no duplicate join table                               |
| Documents          | `app.document`, `app.document_translation`                                                     | Shareable/credential/PDF wrapper around one media asset                                           |
| Sharing            | `app.share_link`, `app.share_redemption`, `app.redeem_share_link()`                            | Hashed tokens, expiry, revocation, limits, atomic redemption and logging                          |
| Portrait           | `app.portrait_revision`, existing Portrait Studio RPCs                                         | Approved derivative selection, versioning and withdrawal                                          |
| Public reads       | `public.public_documents`, `public.public_content`, `public.public_portrait` and the media API | Only approved, public-visibility renditions                                                       |
| Storage            | Five private buckets and operation-scoped policies                                             | Originals private; only approved public derivatives readable                                      |
| Authorization      | `app.owner_session()`, `app.is_owner()`, `app.current_account_id()`, `ownerMutation("aal2")`   | Active owner, live session and AAL2 on every owner operation                                      |
| Audit              | `app.audit_event`                                                                              | Sanitized Vault lifecycle events; tokens and object paths never logged                            |
| Admin              | `/<locale>/owner/admin`, AAL2 page guard, private/no-store responses                           | New `/vault` module inside the existing workspace                                                 |

The Data API schema is `public`; the `app` schema stays unexposed. Application
RPCs are thin `security invoker` wrappers over `security definer` functions
that re-check the owner session, mirroring the Phase 06 editorial and studio
contracts.

## 3. Trust boundaries and authorization

1. **Browser → Next.js server.** Owner requests carry the HttpOnly owner
   session cookie. Mutations require a trusted same-origin `Origin` and
   `sec-fetch-site` check (`trustedMutation`). Uploads are `multipart/form-data`
   with a bounded body.
2. **Next.js server → Supabase.** The server uses the owner's access token, so
   PostgREST and Storage apply RLS. No service-role key is used for normal
   Vault reads, writes or uploads.
3. **Public visitor → public projections.** Anonymous access is limited to
   approved `PUBLIC_VIEW_ONLY`/`PUBLIC_DOWNLOAD` renditions and explicit
   projections. Private originals, metadata and paths never enter HTML, RSC
   payloads, public APIs, sitemap, SEO or analytics.
4. **Restricted delivery.** Share redemption and short-lived signed URL
   creation stay in one narrow server route. The server may use a scoped
   privileged client only for the single `app.redeem_share_link` call and the
   resulting short-lived signed URL; it must not expose a general
   service-role bypass. Negative authorization is tested.
5. **Share tokens.** Tokens are generated with a cryptographically secure
   random source, returned once to the owner in a no-store response, stored
   only as SHA-256 hashes, never logged and never placed in analytics or
   referrers. Redemption is atomic (`for update`) and checks expiry,
   revocation, limits, document visibility and approved restricted asset
   status.

Every new route, server action, RPC and Storage call is reviewed against the
owner/AAL2/live-session gate and the four visibility modes.

## 4. File policy

The pipeline validates the filename, declared MIME, actual signature, derived
extension, size and bounded header-derived image dimensions. The 07.04 decoder
uses a 24-megapixel limit and a five-second processing timeout, checks the
decoder-reported format and page count, and forces full pixel decoding before
storage. Owner previews are re-encoded as WebP, up to 1600 pixels per side,
with orientation applied and metadata stripped. Browser values are never trusted.

| Format | Accepted MIME     | Signature check                | Application maximum | Dimensions / structure                 |
| ------ | ----------------- | ------------------------------ | ------------------- | -------------------------------------- |
| PDF    | `application/pdf` | PDF version line and final EOF | 20 MiB              | Attachment-only delivery               |
| JPEG   | `image/jpeg`      | `FF D8 FF`                     | 10 MiB              | Header dimensions, 16–8192 px per side |
| PNG    | `image/png`       | `89 50 4E 47 0D 0A 1A 0A`      | 15 MiB              | Header dimensions, 16–8192 px per side |
| WebP   | `image/webp`      | `RIFF....WEBP`                 | 10 MiB              | Header dimensions, 16–8192 px per side |

Rejected by default: SVG, HTML, XML, JavaScript, executables/scripts, archives
(ZIP/RAR/7z), office macro formats, TIFF, HEIC/HEIF, AVIF uploads, animated
content beyond what the decoder safely bounds, polyglot files, empty files,
duplicate conflicting bytes and anything outside the table. New formats are
added only with decoding, validation, delivery and tests.

Storage bucket limits remain the existing `eng-bz-originals` 25 MiB,
`eng-bz-portraits`/`eng-bz-public-media` 15 MiB and export/shared buckets
25 MiB. Application limits are stricter. The hosted plan is Supabase Free:
1 GB file storage, 50 MB maximum upload, 5 GB egress, 5 GB cached egress.

## 5. Quotas and safety budgets

Application quotas cover all five buckets. The inventory joins registered
metadata and Storage objects by bucket and path and charges each path once
at the greater recorded size. Orphans and incomplete deletions still count:

- Soft warning at 700 MiB total and 600 files.
- Hard application block at 800 MiB total, leaving provider headroom for
  PostgreSQL, WAL, exports and recovery.
- Per-upload limits in section 4; at most 20 MiB per PDF and 15 MiB per image.
- Rendition budget: 200 MiB, or 25% of the 800 MiB application ceiling.
  Image dimensions and format remain bounded, and each source has at most
  one rendition per preset.
- Category budgets for UI reporting only: originals, public derivatives,
  portraits, shared documents, exports.

The UI labels these as application limits and shows provider Free-plan limits
separately. No quota is presented as a provider guarantee, and no storage is
purchased automatically.

## 6. Upload lifecycle and failure recovery

1. **Preflight (server):** authenticate owner/AAL2/session, trusted origin,
   size limit, quota check, declared MIME and extension checks, CSRF-safe
   request.
2. **Staging:** stream the request body with a real byte ceiling (Content-Length
   is advisory only), then compute SHA-256, verify the actual signature, parse
   bounded header-derived image dimensions and reject unsafe content. The
   UI-generated upload UUID is reused on retry so the same logical upload stays
   idempotent.
3. **Object write:** generate an opaque path
   `{auth-user-id}/{uuid}.{derived-extension}` in the correct private bucket.
   The folder is the live Supabase Auth user id because Storage policies key on
   `auth.uid()`; it is not the application `owner_account` id. The asset UUID is
   generated before upload; retries reuse it.
4. **Metadata finalize:** prove the Storage object exists with the same bucket,
   path, owning Auth user, byte size and MIME type. The application reads the
   object and compares SHA-256 to the validated input before invoking
   finalization, including after a duplicate Storage response. The server reads
   the Storage ID and version before and after the bytes and signs the result
   with a dedicated HMAC key. The assertion is valid for two minutes, binds
   the active owner session and checked metadata, and is verified against the
   locked Storage row. Managed paths reject owner replacement and unstaged
   deletion before and after registration. Finalization
   inserts a private draft original with its checksum, size, MIME, dimensions
   and display filename. Failed finalizations preserve the object for retry or
   reconciliation because a concurrent attempt can finalize the same object.
   Orphaned objects remain visible in usage.
5. **Review:** owner approves or rejects in the Vault. Approval records
   `approved_at`, `approved_by` and an audit event. Rejection/archival never
   exposes the object.
6. **Derivative:** an approved source produces a new `is_original = false`
   `derivative_of` row in `eng-bz-public-media`; the original is untouched.
7. **Publication:** only explicit owner action can set public visibility or
   attach an approved derivative to a public content record or portrait.
8. **Archive/withdraw:** reversible by default; withdrawal immediately removes
   public projections and new object reads.
9. **Deletion:** staged, dependency-checked and idempotent (section 10).

Finalization is idempotent by asset id, object path and checksum. Partial
failures are recoverable: object-without-row and row-without-object cases are
detected, never silently published, and cleaned up only when synthetic or
confirmed orphaned.

## 7. Malware risk and validation limits

No antivirus or content-disarm service is available in this environment.
Therefore:

- Signature validation, decoding and size limits are **not** malware
  scanning. The UI and documentation say so explicitly.
- Uploaded files stay quarantined as private drafts. Nothing is public by
  default.
- PDFs receive a version-line and final EOF check. These checks do not parse
  cross-references or detect encryption, embedded actions or malware. PDFs
  are delivered as attachments, and public downloads require explicit owner
  approval after manual review. Downloads use
  `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff` and
  no-store/private headers.
- The application refuses executable, script, HTML, SVG and archive formats
  rather than attempting to sanitize them.
- Owner approval is a trusted manual decision under the owner's
  responsibility. A future malware scanner can be added behind the same
  `validation_state`/`scan_state` boundary without changing the storage
  contract.

The residual risk of a malicious PDF or image is documented and accepted for
synthetic Phase 07 verification; real documents require owner review and, if
desired, an external scanner before publication.

## 8. Threat model

| Threat                         | Path                          | Mitigation                                                             | Residual risk                              |
| ------------------------------ | ----------------------------- | ---------------------------------------------------------------------- | ------------------------------------------ |
| Anonymous private access       | Direct API/Storage            | RLS, private buckets, AAL2 owner gate, negative tests                  | None expected; must be re-tested           |
| IDOR                           | Guess asset/document/share id | UUIDs, owner-scoped RLS, ownership checks in RPCs                      | UUID leakage still requires authorization  |
| AAL1 or revoked-session bypass | Owner cookies/RPC             | Server re-checks `owner_session()`; live Auth session and `not_after`  | Token theft within session lifetime        |
| MIME spoofing / polyglot       | Upload                        | Signature + extension + decoding + size; reject mismatches             | Decoder bugs                               |
| Path traversal                 | Object name/filename          | Server-generated opaque path; filename display-only and sanitized      | None expected                              |
| Malicious file execution       | Public delivery               | No inline HTML/SVG/scripts; attachment disposition; no-store           | Decoder/PDF viewer risk                    |
| Share token replay             | Share URL                     | SHA-256 hashes, atomic redemption, expiry, revocation, optional limits | Pre-issued signed URLs remain until expiry |
| Token leakage                  | Logs/analytics/referrer       | Token returned once, no logs, `Referrer-Policy`, `noindex`, `no-store` | Browser history/recipient copies           |
| Cross-content attachment       | Content media                 | Owner-scoped RLS and FK constraints; dependency inspection             | Owner mistake                              |
| Unsafe deletion                | Delete action                 | Dependency inspection, staged deletion, audit, explicit confirmation   | Partial failure recovery required          |
| Cache disclosure               | HTTP/CDN                      | Private/no-store owner responses; public derivatives only              | External caches cannot be recalled         |
| Quota exhaustion               | Upload spam                   | Server quotas, size limits, owner-only access                          | Owner-initiated exhaustion                 |
| Storage/database drift         | Partial upload                | Idempotent finalize and orphan detection                               | Manual reconciliation                      |

## 9. Share-token lifecycle

1. Owner selects a restricted document/asset, expiry (bounded future), optional
   maximum redemptions, and view/download scope.
2. Server generates at least 256 bits of random entropy, returns the URL once,
   and stores only the SHA-256 hash in `app.share_link`.
3. Redemption validates hash, expiry, revocation, redemption limit, document
   visibility (`restricted`), approved restricted media and requested
   permission, then increments the count and inserts a minimal redemption row
   atomically.
4. The server issues a short-lived signed URL or streams the approved
   rendition. Tokens and signed URLs are never logged or cached.
   The hosted Storage fallback streams the exact object after validating the
   live 30-second grant. It checks the grant again before responding. The
   server-only Storage credential is reserved for this fallback and delivery
   produces no signed URL for the recipient.
5. Revocation blocks new redemptions and new signed URLs immediately;
   previously issued signed URLs remain valid until their expiry. Previously
   downloaded copies cannot be recalled.

Recipient email entry is not proof of identity. Optional recipient restrictions
are displayed only as advisory unless a verified identity channel exists.

## 10. Archive, restore and safe deletion

- Archive is the default, reversible action and never removes history or
  Storage objects.
- Permanent deletion first inspects dependencies: content attachments,
  documents/translations, published revisions, portrait revisions (original and
  derivative), share links/redemptions, CV/export references and future
  audience contracts.
- A referenced asset cannot be deleted silently. The owner sees the dependency
  list and must remove or replace references first; the RPC re-checks at
  execution time.
- Deletion requires owner/AAL2/live session, trusted origin, explicit
  confirmation and fresh reauthentication for irreversible actions.
- The process is staged: mark `deletion_pending`, delete the Storage object,
  then delete the metadata row. Any failure leaves an idempotent retry state,
  never a dangling public reference.
- Database and Storage are not one transaction; the audit record and
  `validation_state` preserve the recovery trail.
- Tests use synthetic files only; no real owner asset is deleted.

## 11. Audit and observability

Sanitized `app.audit_event` entries: `vault.upload`, `vault.validate`,
`vault.approve`, `vault.reject`, `vault.archive`, `vault.restore`,
`vault.derivative`, `vault.publish`, `vault.withdraw`, `vault.delete`,
`vault.share.create`, `vault.share.revoke`, `vault.share.redeem`. Records include
actor account, entity type/id and minimal metadata. They never include tokens,
signed URLs, object paths, file contents, filenames with sensitive context or
recipient personal data beyond a hash.

## 12. Storage usage and portability

- Stored bytes and counts are read from canonical metadata, not fabricated.
- Per-bucket, per-category and original/derivative totals are owner-only.
- Provider Free-plan limits (1 GB storage, 50 MB upload, 5 GB egress) and
  application limits are shown separately.
- Derivative creation is capped and de-duplicated.
- Application code does not depend on temporary local disk. Upload buffering is
  bounded; large files use Storage APIs. Backup/recovery: database metadata is
  in PostgreSQL, bytes in private Storage; a backup is only complete when both
  are captured and checksums verified.
- Hosting remains portable to Vercel, Render and Cloudflare Workers because the
  server uses standard fetch/Storage boundaries and no provider-only filesystem
  state.

## 13. Planned schema changes (focused forward migrations)

No applied migration is edited. Migrations 25 and 26 add only what the UI and
lifecycle need, without duplicating existing tables:

- `app.media_asset.original_filename text` (display-only, sanitized, bounded).
- `app.media_asset.validation_state text` with `pending`, `validated`,
  `rejected`, `deletion_pending` (default `pending`).
- `app.media_asset.scan_state text` with `not_scanned`, `unavailable`,
  `scanned_clean` (default `not_scanned`; no value is claimed without a real
  scanner).
- `app.media_asset.created_by uuid` referencing `app.owner_account`.
- Vault path-shape constraint and search/filter indexes.
- `app.admin_vault_create_asset`, `admin_vault_list`, `admin_vault_details`,
  `admin_vault_delivery`, `admin_vault_rename`, `admin_vault_review` and the
  owner-only `admin_vault_usage` projection, each with thin `public`
  `security invoker` wrappers.
- Later focused migrations add archive/restore, derivative registration,
  dependency inspection, staged delete and share create/list/revoke.

Share creation still validates restricted document and approved restricted
media; hashes are computed outside the database, so plaintext tokens never reach
PostgreSQL logs.

The existing `share_link.document_id` contract is preserved; shareable assets
are represented by a `document` row (kind `asset`), so no parallel share table
is introduced.

## 14. Verification plan

Focused automated tests:

- Unit: filename sanitization, signature detection, dimension parsing,
  extension/MIME mismatch, size/quota rejection, token generation/hash and
  safe headers.
- PGlite `db:verify` / `db:verify:admin`: migration replay, RLS, function
  privileges, validation states, archive/restore, dependency-blocked delete,
  staged delete and share creation constraints.
- `db:verify:vault`: storage-backed finalize, mismatched owner/size/MIME and
  missing-object rejection, list/search/sort validation, details/rename/review,
  orphan-aware budgets, filename constraints and audit rows.
- Native `db:integration`: real Auth owner, AAL1 denial, AAL2 upload, private
  original denial, anonymous/unrelated denial, storage-backed finalize,
  list/details/rename/review, owner-only delivery lookup with byte comparison,
  approved derivative delivery, publication/withdrawal, share
  expiry/revocation/limits, concurrent redemption, deletion dependencies and
  cleanup.
- Hosted `db:hosted` (read-only by default; `--exercise` only with synthetic
  data and the isolated profile): schema parity, policies, advisors and
  cleanup.
- Chromium: EN/AR/TR Vault, RTL, themes, mobile/desktop, keyboard, axe, empty
  and error states, upload progress, preview and confirmation dialogs.
- Smoke/browser regressions: all 21 public locale routes, no private data in
  HTML/RSC, owner route denial, no-store/noindex.

Synthetic fixtures only: fictional names, generated images/PDFs, synthetic
Auth users and fixed run markers. Cleanup in FK order and verify zero
remaining rows/objects.

## 15. Implementation increments

| Increment | Content                                           | Exit evidence                                           |
| --------- | ------------------------------------------------- | ------------------------------------------------------- |
| 07.01     | This architecture and threat model                | Docs review, link and requirement check, security scans |
| 07.02     | Migration + server upload pipeline + validators   | Unit + PGlite + native Auth upload/denial tests         |
| 07.03     | Localized Vault interface                         | Chromium EN/AR/TR, axe, keyboard, empty/error states    |
| 07.04     | Image derivatives and Portrait Studio integration | Synthetic derivative lifecycle and browser evidence     |
| 07.05     | Restricted sharing UI and delivery                | Expiry/revocation/limit/concurrency tests               |
| 07.06     | Archive, dependency-safe deletion and usage       | Synthetic deletion and quota tests                      |
| 07.07     | Native/hosted integration, cleanup and closure    | Full gates, CI, parity, Arabic owner report             |

Each increment is committed and pushed only after its focused checks and the
staged/history scanners pass.

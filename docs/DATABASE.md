# Database design

Phase 09 stores audience compositions and immutable draft and publication revisions in the private `app` schema. The audience RPCs enforce the active owner, live session and AAL2 for private state and writes. Public reads join the live audience revision to eligible canonical content. Evidence relationships are read from the source's reviewed revision snapshot and joined to exact-locale published targets. The chronological Journey view combines canonical subtype dates without copying editorial records.

The Phase 04 foundation models canonical editorial records once, localizes them per review revision, and publishes all three locales atomically. PostgreSQL is the physical source of truth. The Supabase Data API exposes only filtered `security_invoker` views; all 57 canonical tables stay in the unexposed `app` schema.

Migration `20261208100807` extends the existing owner check with a live Supabase Auth session, active owner role and AAL2. The two owner-security RPCs expose coarse assurance and a fixed, owner-scoped projection of Auth activity. Trusted operator provisioning controls allowlist assignments. An authenticated session cannot modify its allowlist entry or insert directly into application audit records. The existing publication functions continue recording trusted actor IDs. [Authorization and recovery](OWNER_AUTH.md).

```mermaid
erDiagram
    OWNER_ACCOUNT ||--o{ CONTENT_VERSION : authors
    OWNER_ACCOUNT ||--o{ TRANSLATION_REVIEW : reviews
    OWNER_ACCOUNT ||--o{ AUDIT_EVENT : logs
    CONTENT_ITEM ||--o{ CONTENT_TRANSLATION : localizes
    CONTENT_ITEM ||--o{ CONTENT_VERSION : snapshots
    CONTENT_ITEM ||--o{ CONTENT_MEDIA : links
    CONTENT_ITEM ||--o| CONTENT_PUBLICATION : publishes
    CONTENT_ITEM ||--o| PROFILE : extends
    CONTENT_ITEM ||--o| EDUCATION : extends
    CONTENT_ITEM ||--o| EXPERIENCE : extends
    CONTENT_ITEM ||--o| LEADERSHIP_ROLE : extends
    CONTENT_ITEM ||--o| VOLUNTEERING_ROLE : extends
    CONTENT_ITEM ||--o| PROJECT : extends
    CONTENT_ITEM ||--o| SKILL : extends
    CONTENT_ITEM ||--o| LANGUAGE : extends
    CONTENT_ITEM ||--o| RESEARCH : extends
    CONTENT_ITEM ||--o| PUBLICATION : extends
    CONTENT_ITEM ||--o| ARTICLE : extends
    CONTENT_ITEM ||--o| CREDENTIAL : extends
    CONTENT_ITEM ||--o| ACHIEVEMENT : extends
    CONTENT_ITEM ||--o| CONFERENCE : extends
    CONTENT_ITEM ||--o| TIMELINE_ENTRY : extends
    CONTENT_ITEM ||--o| GALLERY_ITEM : extends
    ORGANIZATION ||--o{ EDUCATION : hosts
    ORGANIZATION ||--o{ EXPERIENCE : employs
    ORGANIZATION ||--o{ LEADERSHIP_ROLE : hosts
    ORGANIZATION ||--o{ VOLUNTEERING_ROLE : hosts
    ORGANIZATION ||--o{ CONFERENCE : organizes
    ORGANIZATION ||--o{ TIMELINE_ENTRY : associates
    CONTENT_TRANSLATION ||--o| TRANSLATION_REVIEW : reviews
    PROJECT ||--o{ PROJECT_TECHNOLOGY : uses
    TECHNOLOGY ||--o{ PROJECT_TECHNOLOGY : used_by
    PROJECT ||--o{ PROJECT_METRIC : reports
    MEDIA_ASSET ||--o{ CONTENT_MEDIA : referenced_by
    MEDIA_ASSET ||--o{ MEDIA_TRANSLATION : localizes
    MEDIA_ASSET ||--o| DOCUMENT : stores
    MEDIA_ASSET ||--o{ PORTRAIT_REVISION : renders
    DOCUMENT ||--o{ DOCUMENT_TRANSLATION : localizes
    DOCUMENT ||--o{ SHARE_LINK : shares
    SHARE_LINK ||--o{ SHARE_REDEMPTION : redeems
    APPEARANCE_PRESET ||--o{ APPEARANCE_REVISION : versions
    APPEARANCE_REVISION ||--o{ PAGE_SECTION : orders
    APPEARANCE_REVISION ||--o{ FEATURED_CONTENT : features
    APPEARANCE_REVISION ||--o{ APPEARANCE_PAGE_OVERRIDE : overrides
    APPEARANCE_REVISION ||--o{ APPEARANCE_ASSET : binds
    APPEARANCE_PUBLICATION ||--|| APPEARANCE_REVISION : points_to
    SEO_REVISION ||--o{ SEO_PAGE_OVERRIDE : overrides
    SEO_PUBLICATION ||--|| SEO_REVISION : points_to
    CONTENT_ITEM ||--o{ SEO_REDIRECT : redirects
    CV_PROFILE ||--o{ CV_SECTION : orders
    CV_PROFILE ||--o{ CV_EXPORT : produces
    IMPORT_BATCH ||--o{ IMPORT_STAGING_RECORD : stages
    CONTENT_ITEM ||--o{ AI_SOURCE : provenance
```

## Physical schema

Three schemas have distinct roles:

- `app` holds 57 canonical tables, constraints, triggers, helpers and publishing functions. It is not exposed through the Data API. Grants are revoked from `anon` and `authenticated` by default.
- `public` holds 31 explicit `security_invoker = true` views. They run with the caller's privileges, so source-table grants and RLS policies still apply. Only these views can be exposed.
- `storage` is Supabase-managed. The foundation creates five private buckets and object policies; no bucket is public.

The local verification harness creates minimal stand-ins for `auth.uid()` and the storage tables because PGlite does not include the Supabase services. Production uses the real managed objects.

### Migration order

| Order | Migration                                                | Purpose                                                                                                          |
| ----- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 1     | `20261206090000_schemas_and_types.sql`                   | Schemas, roles, enums, updated-at trigger and visibility/locale helpers                                          |
| 2     | `20261206090100_owner_account.sql`                       | Trusted owner allowlist, `is_owner()` and `current_account_id()`                                                 |
| 3     | `20261206090200_media_and_documents.sql`                 | Media metadata, localized alt text, documents, share links and redemptions                                       |
| 4     | `20261206090300_content_lifecycle.sql`                   | Canonical items, revisions, reviews, versions, publication and profile data                                      |
| 5     | `20261206090400_domains.sql`                             | Typed domain extensions, technologies, metrics, evidence and kind guards                                         |
| 6     | `20261206090500_appearance.sql`                          | Appearance presets, revisions, sections, featured content, overrides and assets                                  |
| 7     | `20261206090600_operations.sql`                          | CV metadata, contact intake, audit events, backups, imports and AI provenance                                    |
| 8     | `20261206090700_publishing_functions.sql`                | Revision guards, atomic content publication, appearance publish/draft/restore                                    |
| 9     | `20261206090800_security.sql`                            | Deny-by-default grants, owner policies and public RLS projections                                                |
| 10    | `20261206090900_public_views.sql`                        | Filtered `security_invoker` views for content, profile, media and appearance                                     |
| 11    | `20261206091000_storage.sql`                             | Private buckets and object policies                                                                              |
| 12    | `20261206091100_default_appearance.sql`                  | Published Phase 03.3 baseline generated from the typed JSON contract                                             |
| 13    | `20261206091200_organizations_and_articles.sql`          | Normalized `organization` entity, FK links and `article` domain extension                                        |
| 14    | `20261206091300_site_settings_seo_and_portrait.sql`      | Site settings, SEO Studio revisions/redirects, Portrait Studio and share redeem                                  |
| 15    | `20261206091400_extended_security_and_views.sql`         | RLS, least-privilege grants and 15 additional `security_invoker` public views                                    |
| 16    | `20261206092259_publication_revision_guards.sql`         | Owner-checked publication writes, immutable editorial revisions and draft-only studio edits                      |
| 17    | `20261206092300_portrait_and_share_access.sql`           | Live portrait binding for public reads, original-file boundaries and restricted asset redemption                 |
| 18    | `20261206092654_storage_owner_and_redirect_policies.sql` | Operation-scoped Storage reads, owner-only authority and redirect cleanup                                        |
| 19    | `20261208080000_function_search_path_hardening.sql`      | Pins `search_path = ''` on all remaining `app` helper and trigger functions (Security Advisor lint 0011)         |
| 20    | `20261208100807_owner_session_assurance.sql`             | Owner account, live Auth session and AAL2 gate                                                                   |
| 21    | `20261208174853_keep_owner_rpc_definers_private.sql`     | Invoker wrappers with reserved privilege elevation outside the Data API                                          |
| 22    | `20261208181856_admin_overview.sql`                      | Owner dashboard statistics and private read projections                                                          |
| 23    | `20261209031124_admin_editorial.sql`                     | Editorial drafts, shared metadata, revision-aware review and guarded mutations                                   |
| 24    | `20261209031126_admin_studios.sql`                       | Versioned studios, portrait bindings, assets, activity and maintenance                                           |
| 25    | `20261210120000_vault_upload.sql`                        | Phase 07 Vault originals: signature-backed format guard, private draft metadata, quota-scoped finalize and usage |
| 26    | `20261210130000_vault_review.sql`                        | Storage-backed finalize, Vault list/details/rename/review, delivery lookup and orphan-aware budgets              |
| 27    | `20261211184452_vault_immutable_objects.sql`             | Restrictive Storage policies protect registered objects from replacement and unstaged owner deletion             |
| 28    | `20261211191251_vault_upload_attestation.sql`            | Server-signed upload finalization tied to verified bytes, the live owner session and the Storage ID and version  |
| 29    | `20261211193324_vault_image_derivatives.sql`             | Persistent private WebP drafts with version-bound stored bytes                                                   |
| 30    | `20261211230931_vault_derivative_review.sql`             | Owner details and explicit private review of attested derivatives                                                |

## Schema dictionary

| Domain                 | Tables                                                                                                                                                                        | Key constraints, indexes and security boundaries                                                                                                                                         |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity & auth        | `owner_account`                                                                                                                                                               | `auth_user_id` unique; active allowlist checked by `app.is_owner()`; zero `anon` grant                                                                                                   |
| Content core           | `content_item`, `content_translation`, `translation_review`, `content_version`, `content_publication`, `content_media`                                                        | `(kind, slug)` unique; single `profile` index; `origin = 'owner_manual'`; revision-pinned reviews; immutable published revisions; atomic 3-locale publication gate                       |
| Profile & orgs         | `profile`, `professional_link`, `organization`                                                                                                                                | HTTPS-only links; single active profile; `organization.approved` + public visibility gate                                                                                                |
| Academic & work        | `education`, `experience`, `leadership_role`, `volunteering_role`, `conference`, `timeline_entry`                                                                             | `assert_content_kind` triggers; chronological date/year checks; nullable `organization_id` FK                                                                                            |
| Projects & skills      | `project`, `technology`, `project_technology`, `project_metric`, `skill`, `language`, `evidence`                                                                              | Verified metrics require `source_url`; skill levels bounded `1..5`; public evidence requires `approved = true`                                                                           |
| Research & credentials | `research`, `publication`, `article`, `credential`, `achievement`, `gallery_item`                                                                                             | DOI regex check; HTTPS canonical/verification URLs; `assert_content_kind` guards                                                                                                         |
| Media & Vault          | `media_asset`, `media_translation`, `document`, `document_translation`, `share_link`, `share_redemption`                                                                      | Private-by-default; SHA-256 checksum & token hashes (never plaintext); `download_allowed` implies `public_download`; `redeem_share_link` checks expiry, revocation and `max_redemptions` |
| Appearance & Portrait  | `appearance_preset`, `appearance_revision`, `appearance_publication`, `page_section`, `featured_content`, `appearance_page_override`, `appearance_asset`, `portrait_revision` | Single live `id = 1` pointer; top-level key & schema-version guard; `portrait_revision` separates private original from approved public derivative and supports withdrawal               |
| SEO & Settings         | `site_setting`, `seo_revision`, `seo_publication`, `seo_page_override`, `seo_redirect`                                                                                        | `is_public` split on `site_setting`; `seo_revision_guard` blocks indexing outside `production` with verified domain; redirects exclude `/admin` and `/api` and hide private targets      |
| Operations & future    | `cv_profile`, `cv_section`, `cv_export`, `contact_message`, `audit_event`, `backup_record`, `import_batch`, `import_staging_record`, `ai_source`                              | Owner-only RLS; immutable audit log inserts; AI provenance requires `approved_by` unless `manual`                                                                                        |

## Editorial lifecycle

One `content_item` row holds the slug, kind, status, visibility, featured flag and shared technical fields. Domain tables extend it by `content_item_id`, and a trigger rejects a domain row whose item kind does not match. This prevents duplicated metadata across translations.

`content_translation` stores one owner-manual revision per item and locale (`en`, `ar`, `tr`). `translation_review` is unique per translation and revision. Editing a draft in place deletes its prior review. Once a revision has been published, its translations and approvals remain immutable after withdrawal. The owner creates a new revision for edits. The migration permits only `owner_manual` origin.

Phase 06 stages shared metadata in one owner-only `editorial_draft` row per item. It changes the canonical live data only during publication. The admin write transaction locks the canonical row and compares its timestamp before saving, reviewing, publishing, withdrawing or restoring. A revision snapshot never creates a second canonical item.

`app.publish_content_item(item_id, revision)` runs in one transaction. It locks the item, snapshots the revision, verifies that EN, AR and TR are complete, owner-manual and approved at that exact revision, then writes the publication pointer, snapshot, status and audit event. Publishing one locale early is impossible. `app.unpublish_content_item` removes the pointer and archives the item with an audit event.

Public views join the item, its publication revision and its translation. The translation RLS policy additionally calls `app.has_approved_review`. That security-definer probe avoids a policy recursion and keeps review rows ungranted to anonymous readers.

## Appearance, SEO and Portrait lifecycles

`appearance_preset` groups revisions. `appearance_revision` stores the full validated JSON contract, a status (`draft`, `published`, `archived`), the schema version and the source revision. `appearance_publication` is a single-row pointer (`id = 1`) to the live revision, so publishing is one atomic update. `app.restore_default_appearance` targets revision 1 of the default preset, which is the accepted Phase 03.3 baseline.

`seo_revision` and `seo_publication` follow the same atomic single-pointer pattern. Drafts are invisible to `anon` and non-owner authenticated users. `app.validate_seo_revision` prevents setting `allowIndexing = true` unless `environment = 'production'` and `verifiedDomain` is non-empty. `public.public_sitemap_entries` exposes only `published`, public-visibility items with all three approved manual locales.

`portrait_revision` stores private original references (`original_media_asset_id`) separately from approved public derivatives (`derivative_media_asset_id`). `public.public_portrait` omits `original_media_asset_id` and immediately hides any portrait whose status becomes `withdrawn`.

## Vault lifecycle

Migration 28 replaces the directly executable upload finalizer with
`public.admin_vault_finalize_attested`. Its invoker wrapper calls an internal
verifier that checks the live AAL2 owner, signature age, signed metadata, and
locked Storage identity. Only the application signs after reading and hashing
the stored bytes and checking the same object version before and after that
read. The verified Storage ID and version are recorded together. A legacy
record without those fields has no server-processing attestation.

Store a random 32-byte key as lowercase hex in the server-only
`ENG_BZ_VAULT_PROCESSING_KEY` environment setting and the matching
`eng_bz_vault_processing_v1` Supabase Vault secret. Provision them through the
approved environment's private operator channel. A missing server key stops
uploads before the Storage write. A missing database key stops finalization
and leaves any uploaded object for recovery. The isolated integration
harnesses temporarily provision and remove their own synthetic key.

Phase 07 keeps private originals in `eng-bz-originals`/`eng-bz-portraits` and only records metadata through `app.admin_vault_create_asset`. The database re-checks the derived extension, the server-generated path `{auth.uid()}/{asset-uuid}.{extension}`, the MIME/kind pairing, per-format byte limits, image dimensions, the SHA-256 checksum shape and a sanitized display filename. A row starts as `draft`, `private`, `is_original = true` and `validation_state = 'validated'`; approval, derivatives and publication remain separate owner actions, so an upload can never publish itself.

Finalization is idempotent for the same actor, path and checksum and returns the existing asset id; a conflicting retry raises `23505`. Before writing metadata it re-reads `storage.objects` and requires the exact bucket, path, owning live Auth user, byte size and MIME type, so a fabricated path or mismatched object cannot create a row. Quota decisions take `pg_advisory_xact_lock` and compare both non-deleted metadata bytes/files and the real Storage-object totals for `eng-bz-originals`/`eng-bz-portraits`; orphaned objects and `deletion_pending` rows therefore remain inside the 800 MiB/700 file ceiling. `public.admin_vault_usage()` is a `security_invoker` projection that returns `null` for non-owners and reports live, pending-deletion, storage and orphan totals.

`public.admin_vault_list()` supports bounded search, kind/status/validation filters, newest/oldest/largest/name sorting and pagination without returning bucket or object paths. `admin_vault_details()` returns review metadata and dependency counts, `admin_vault_rename()` is timestamp-checked, `admin_vault_review()` approves or rejects without changing visibility, and `admin_vault_delivery()` resolves one object only for an AAL2 owner so the server can stream it. Delivery is attachment-only for PDFs; no signed URL or path appears in a response. `scan_state = 'unavailable'` records honestly that no malware scanner exists; signature, size and dimension checks are not scanning.

## Grants, RLS and storage

Registered assets use immutable Storage paths for authenticated owner requests.
The restrictive update policy blocks replacement or moves involving a
registered path. The delete policy requires `deletion_pending` before an
owner can remove the bytes of a registered asset. These conditions supplement
the existing active-owner, live-session and AAL2 Storage checks. The
application lifecycle will separately enforce dependencies and fresh
reauthentication before staging permanent deletion.

- RLS is enabled on all 58 `app` tables. No policy names `public`; every policy names `anon`, `authenticated` or both.
- `anon` receives `SELECT` only on tables used by public projections and no access to owner accounts, reviews, share links, share redemptions, audit events, contact messages, non-public site settings or backups.
- `authenticated` gains owner rows through `app.is_owner()`, which matches `auth.uid()` to a current Auth user and an active `owner` entry on the trusted allowlist.
- Publishing, draft creation, rollback and share redemption functions use `security definer` with `search_path = ''`, revoked from `PUBLIC` and granted only to `authenticated` (with `app.is_owner()`) or `service_role` (`app.redeem_share_link`).
- All 31 public views are `security_invoker`; none bypasses RLS. Their columns omit object paths, bucket names, token hashes, original portrait IDs and checksums except the public media checksum needed for cache validation.
- Five private buckets cover originals, portraits, public derivatives, private exports and shared documents. For anonymous and unrelated users, Storage permits object reads and metadata for approved `PUBLIC_VIEW_ONLY`/`PUBLIC_DOWNLOAD` derivatives in `eng-bz-public-media`. A portrait derivative additionally needs a live portrait revision.
- Share links store only a SHA-256 token hash, expiry, revocation and redemption counts. No plaintext token column exists.
- Publication pointers and editorial snapshots are written through the owner-checked SQL functions. Studio changes through the authenticated role are limited to drafts, including their child rows.

## Generated types and adapters

`npm run db:types` applies the migrations in PGlite, introspects tables, views, enums, functions and foreign keys, and writes `src/lib/supabase/database.types.ts`. The file is generated; do not edit it by hand.

`src/lib/supabase/environment.ts` binds the HTTPS origin in `SUPABASE_URL` to the owner-verified `SUPABASE_PROJECT_REF`. It accepts a publishable key or legacy anon JWT in `SUPABASE_ANON_KEY`. The server-only adapter uses the approved local repository by default and selects Supabase only with explicit `ENG_BZ_CONTENT_PROVIDER=supabase`. It enforces complete 3-locale groups and returns configuration or query errors to the caller. The public routes still use the approved local repository. `src/lib/design/repository.ts` and `src/lib/seo/repository.ts` validate published rows before rendering.

## Local verification

```text
npm run db:verify       # PGlite: 19 migrations + lifecycle, appearance, SEO, portrait, share-link and negative RLS/storage tests
npm run db:types        # regenerate typed schema bindings
npm run db:integration  # real local Auth, Data API, Storage, RLS and signed-URL suite; reads stack status JSON from stdin
npm run db:hosted       # read-only hosted migration, catalog, cleanup and advisor verification
npm test                # appearance, SEO, repository adapter and environment contracts
```

The integration suite is the real-service check. Start the isolated stack described in [TESTING.md](TESTING.md#local-full-stack-integration), then pipe the status JSON into the command. It rejects a linked project or non-loopback endpoint and uses synthetic records only.

## Remote gate

All 19 ordered migrations are applied to the verified personal project `eng-bz-platform` (`dmzpwdivmcpdujscsnow`, `eu-central-1`, Free plan) under organization `eng-BZ` (`amscqxuqtpzucemrgkzg`). The Nation's Youth Union account and all of its resources remain excluded.

The hosted synthetic exercise (`npm run db:hosted -- --exercise`) verified PostgreSQL `17.12` (`17.12.0.002`) schema, Auth, Data API, Storage, signed URLs, CDN withdrawal behavior, Security Advisor, Health Advisor, and application connectivity using synthetic records cleaned up in FK order.

## Backup and recovery

Publication and audit writes are transactional. `backup_record` tracks full, schema, content and media backups with status and checksums. Restore uses the ordered migrations, then a verified backup, then the publication pointers. Both the accepted Phase 03.3 appearance baseline and the Phase 04 non-indexable SEO baseline are stored as code-level JSON contracts and published initial database revisions, so they can be restored atomically at any time. A real backup and restore drill remains pending with the verified remote project.

## CV Studio migrations 42–48

The CV contracts pin reviewed content and a private Storage object to an
immutable approved revision. Live active-owner AAL2 governs authoring and
download. The quota lock serializes export registration. Restricted sharing
reuses Vault grants, and public verification returns only whether an opt-in
code and checksum match. Confirmed native and hosted migration parity is 48.

## Phase 10 migration set

Migrations 60–66 cover the GitHub queue and signed scheduler, signed contact intake and replies, separate search projections, card versioning and Journey search scope. The protected tables have RLS and private schema grants. The public RPCs are invoker wrappers using narrow inputs. Public search and card reads derive from live publications. The database verifies GitHub staging and contact intake or delivery with distinct Vault entry names and domain-bound proofs. Apply only forward migrations after scoped dry-runs, using the authorized project and explicit isolated profile under the [isolation gate](SUPABASE_ISOLATION.md).

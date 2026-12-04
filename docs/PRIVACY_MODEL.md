# Publication and privacy

Store publication state and visibility separately. A public response requires a published, owner-approved record, the permitted operation for its visibility, and a sanitized projection. Drafts and sensitive originals default to private. Apply the same rule to documents, CVs, credentials, portraits, gallery, research and project attachments.

| Access mode        | View                                           | Download                                                                         |
| ------------------ | ---------------------------------------------- | -------------------------------------------------------------------------------- |
| `PRIVATE`          | Authenticated owner                            | Owner after authorization                                                        |
| `RESTRICTED`       | Authorized owner or valid share grant          | Explicit share permission and a short-lived delivery URL                         |
| `PUBLIC_VIEW_ONLY` | Approved public preview or redacted derivative | Original remains private. Visitors can still save or capture what they can view. |
| `PUBLIC_DOWNLOAD`  | Approved public rendition                      | Explicitly approved file only                                                    |

Use cryptographically random share tokens and store hashes. Check expiry, revocation, optional recipient and use count atomically. Log redemption with minimal data and issue short-lived scoped file delivery. Revocation prevents future delivery. Previously downloaded copies remain with recipients.

Enforce policy on the server and at database and storage boundaries. Private data must be excluded from HTML, RSC payloads, API responses, direct object access, metadata, public search and sitemap, AI retrieval, analytics, error output, logs, browser and PWA caches, and Git. Protected responses use no-store semantics and access is exercised with negative tests.

Original portrait uploads, transparent source variants and CV originals remain in private storage. Serve only derivatives approved for a given page or audience. Strip metadata where appropriate and never expose original paths in public configuration.

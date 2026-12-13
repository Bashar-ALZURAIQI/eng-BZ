# Phase 10.1 requirements inventory

The authorization provides the counts below. The original individual descriptions and IDs were unavailable in the accessible repository and attachments at intake. Reserved ranges are provisional inventory slots, not original owner IDs. Every slot requires source reconciliation. Implementation, test, and owner acceptance evidence for these slots is pending.

| Reserved range  | Area                |                Count |
| --------------- | ------------------- | -------------------: |
| +               | SEC-01–SEC-09       | Security and account | 9   |
| DASH-01–DASH-18 | Dashboard           |                   18 |
| CNT-01–CNT-16   | Content editor      |                   16 |
| ORG-01–ORG-08   | Organizations       |                    8 |
| GIT-01–GIT-18   | GitHub              |                   18 |
| CON-01–CON-16   | Contact Center      |                   16 |
| UX-01–UX-12     | Usability           |                   12 |
| CARD-01–CARD-16 | Digital card        |                   16 |
| APP-01–APP-18   | Appearance          |                   18 |
| MOT-01–MOT-10   | Motion              |                   10 |
| POR-01–POR-20   | Portrait            |                   20 |
| VLT-01–VLT-35   | Vault               |                   35 |
| CV-01–CV-48     | CV Studio           |                   48 |
| PF-01–PF-40     | Portfolio           |                   40 |
| SEO-01–SEO-50   | SEO                 |                   50 |
| AUD-01–AUD-50   | Activity and audit  |                   50 |
| SYS-01–SYS-72   | Settings and system |                   72 |
|                 | Total               |                  456 |

Once reconciled, each source item must record its ID, exact description, existing behavior or gap, relevant source files, implementation commit, test evidence, and owner acceptance. Keep the 67 existing requirements in their original traceability matrix.

## Explicit workspace requirements

| ID    | Requirement                                                                                             | Status           | Source                                | Commit and evidence                | Owner acceptance |
| ----- | ------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------- | ---------------------------------- | ---------------- |
| WS-01 | Keep the desktop header and sidebar anchored in a viewport-height layout.                               | Verified locally | Admin layout and workspace styles     | Authenticated seven-width Chromium | Pending          |
| WS-02 | Give the sidebar and content separate vertical scrolling with contained scroll chaining.                | Verified locally | Workspace styles                      | Authenticated seven-width Chromium | Pending          |
| WS-03 | Keep resizing, sticky controls and responsive content free of unintended horizontal overflow.           | Verified locally | Workspace styles                      | Authenticated seven-width Chromium | Pending          |
| WS-04 | Provide a mobile modal navigation drawer with background scroll lock, keyboard access and focus return. | Verified locally | Admin navigation and workspace styles | Authenticated seven-width Chromium | Pending          |
| WS-05 | Group existing modules with toggles, search, icons, active state and breadcrumbs.                       | Verified locally | Admin navigation                      | Authenticated seven-width Chromium | Pending          |

## Explicit follow-on implementation scope

These checkpoints track the scope written in the authorization. Each remains open until the component deliverables have separate evidence.

| Checkpoint | Explicit scope                                                                           | Starting point                                                            |
| ---------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| WS-06      | Shared compact controls, settings layouts, action bars and unsaved navigation protection | Form feedback, field grids and editor unload protection                   |
| WORK-02    | Operational dashboard, searchable editorial library and organization management          | Metrics, audit activity, canonical records and manual locale approval     |
| WORK-03    | GitHub review and synchronization, message workspace and digital card editing            | Signed evidence, restricted inbox, controlled replies and reviewable card |
| WORK-04    | Visual Appearance, Motion and Portrait workflows                                         | Validated studios and Vault portrait processing                           |
| WORK-05    | File management, private WebP delivery and real PDF and DOCX CV export                   | Attested Vault assets, restricted delivery and generated PDFs             |
| WORK-06    | Portfolio composition, revisions and SEO preview and validation                          | Exact-locale publication, audience revisions and SEO drafts               |
| WORK-07    | Searchable activity, security usability and System Control Center                        | Owner security, audit records, access and maintenance controls            |
| WORK-08    | Authorized local regressions, screenshots and acceptance evidence                        | Phase 10 test suite and isolated native review environment                |

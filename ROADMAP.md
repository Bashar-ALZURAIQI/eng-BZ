# Delivery roadmap

Each phase preserves approved requirements and must record test evidence and blockers in the [traceability matrix](docs/REQUIREMENTS_TRACEABILITY.md). Begin each phase after owner authorization.

| Phase | Deliverables and exit evidence                                                                                                                                                                                                                                                                                                                                                                                         |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 00    | Verified public Git workflow, privacy and architecture documentation, localized static preview, typed navigation and portrait contract, reproducible checks and history scanning.                                                                                                                                                                                                                                      |
| 01    | Design tokens, original vector logo and icon family, social preview, light and dark treatments, accessible typography and component primitives. Review mobile, RTL, and contrast.                                                                                                                                                                                                                                      |
| 02    | Seven localized public navigation groups, content-backed homepage and detail shells, accessible skills and project discovery, responsive portrait foundation, manual-only editorial publication gate, and verified browser behavior. Real editorial publication requires the owner's reviewed EN, AR, and TR versions.                                                                                                 |
| 03    | Living Engineering Environment, cinematic portrait foundation, persisted motion controls, lifecycle and device limits, a development showcase, and comparable production Lighthouse and browser evidence. Approved portrait and physical-device review remain follow-up work.                                                                                                                                          |
| 03.1  | Three development-only concepts and multilingual type specimens. The owner selected the Signature Hybrid and four public fonts.                                                                                                                                                                                                                                                                                        |
| 03.2  | Signature Hybrid implementation technically closed. The owner selected its direction and four typefaces, then declined visual acceptance of the layout. Phase 03.3 addresses the layout findings.                                                                                                                                                                                                                      |
| 03.3  | Professional UI/UX, Adaptive Content Layout and Global Visual Refinement. Compact navigation, editorial hierarchy, RTL, sparse and populated layouts, and before/after browser and performance evidence. The owner accepted the visual result and authorized Phase 04.                                                                                                                                                 |
| 04    | Isolated Supabase and PostgreSQL foundation, typed appearance and design-configuration contracts, local and hosted migrations, RLS, storage privacy, Security Advisor and application connectivity tests on the verified `eng-bz-platform` project. The owner accepted the Phase 03.3 design as the baseline. [Isolation gate](docs/SUPABASE_ISOLATION.md).                                                            |
| 05    | Owner authentication, live-session checks, AAL2 for private records and publication, localized Security Center and recovery instructions, native and hosted synthetic verification. Real account activation depends on approved Auth settings and recovery-channel confirmation. [Owner auth](docs/OWNER_AUTH.md).                                                                                                     |
| 06    | Admin Command Center, content workflows, versioning, translation, appearance and Portrait Studio, activity and maintenance controls.                                                                                                                                                                                                                                                                                   |
| 06.1  | Complete supported appearance, motion, portrait and page-override runtime consumers; maintain EN/AR/TR admin labels; document Phase 07 and deletion boundaries. Owner-gated live publication and unsupported future audiences remain explicitly pending.                                                                                                                                                               |
| 07    | Private Vault, secure upload validation, private delivery, expiring revocable sharing, image derivatives, dependency-safe deletion and authorization tests. Architecture and threat model in [PHASE_07_PRIVATE_VAULT.md](docs/PHASE_07_PRIVATE_VAULT.md).                                                                                                                                                              |
| 08    | CV Studio, six templates, multilingual PDF rendering, preview, versioning and private export with document verification.                                                                                                                                                                                                                                                                                               |
| 09    | Professional and academic profiles, Interactive Skills Map, Journey, credentials, gallery, research and publication views using reviewed records.                                                                                                                                                                                                                                                                      |
| 10    | Reviewed GitHub imports, Contact Center, public and admin search, and the digital business card with QR and vCard.                                                                                                                                                                                                                                                                                                     |
| 11    | Ask Bashar AI, predefined Developer Terminal, Engineering Knowledge Graph, Labs, approved activity feed, and reliable achievement statistics.                                                                                                                                                                                                                                                                          |
| 12    | Full translations and RTL, SEO, analytics and optional public-only PWA caching.                                                                                                                                                                                                                                                                                                                                        |
| 13    | Browser, accessibility, security, performance and restore verification. Resolve severe findings before release.                                                                                                                                                                                                                                                                                                        |
| 14    | Evaluate Vercel, Render and Cloudflare Workers against measured Türkiye connectivity, cold starts, uptime, domain portability, rollback, outage behavior and backup recovery; then verify environment boundaries and obtain owner approval for production deployment, canonical domain and indexing. No provider is selected in Phase 04. See [deployment evaluation](docs/DEPLOYMENT.md#phase-14-hosting-evaluation). |
| 15    | Owner handover, backup and restoration drills, operations documentation, and maintenance cadence.                                                                                                                                                                                                                                                                                                                      |

Phase 06.1 implementation and isolated native authenticated verification are
complete, including protected Home/About draft previews, AAL2 publication and
restoration, synthetic cleanup, and the 24-migration integration suite. Six
implementation increments and documentation closeout
`d129ccac03af0461ffdc23140a71136ec995ea94` are published with successful
Quality workflows. Final status commits `d824155a3a2c7efcb94586cc481e6668456b7cb1`
and `5d6d73b3d325359669fdd830005ef3340e8d4323` were pushed together; the
tested tip passed [48349639994](https://github.com/Bashar-ALZURAIQI/eng-BZ/actions/runs/48349639994).
The isolated publication worktree matched `origin/main` and was clean after
the push; see
[PROGRESS.md](PROGRESS.md). Real owner activation, private asset
upload/processing, unsupported portrait audiences, physical-device review,
Lighthouse remeasurement, deployment and indexing remain outside this phase.

The owner accepted Phase 07 and authorized Phase 08. The architecture and threat
model are documented in
[PHASE_07_PRIVATE_VAULT.md](docs/PHASE_07_PRIVATE_VAULT.md); it reuses the
existing media, document, share-link, Storage and owner-authorization
contracts. Phase 07.02 adds the secure upload pipeline: signature, dimension,
size and name validation in the server, a private-draft finalize RPC with
server-generated paths and an advisory-locked quota, honest scanner state and
local/native/hosted denial tests. The localized Vault and private delivery
are published. Phase 07.04 verifies stored-byte checksums, concurrent upload
retries, image decoding, private WebP previews, protected Storage paths and
server-attested finalization in the isolated native environment. Native Auth
and Storage verified generated portrait renditions, revision-bound attachments
and withdrawal. Native verification covers restricted WebP and PDF delivery,
prepared PDF renditions, archive and restore, dependency-aware deletion, and
orphan reconciliation across the five buckets. Native and hosted migration
histories match at 41. Phase 07 acceptance is recorded. See the
[Arabic owner handover](docs/PHASE_07_OWNER_AR.md) and [verification record](PROGRESS.md).
Phase 08 implements localized CV drafting, review, versioning, six templates, private PDF export, restricted sharing and revocable verification. The known PDF reader differences and offline wording provider boundary are documented in the [Arabic owner guide](docs/PHASE_08_OWNER_AR.md) and [verification record](PROGRESS.md).

The owner accepted Phase 08 and authorized Phase 09. Work and acceptance evidence are tracked in the [portfolio architecture](docs/PHASE_09_PORTFOLIO.md) and [progress record](PROGRESS.md).

The Phase 09 technical scope includes protected composition preview and restoration, canonical evidence and chronology, explicit audience CV downloads, and revision-bound Gallery images. Use the [Arabic owner guide](docs/PHASE_09_OWNER_AR.md) for the real-content checklist and the [progress record](PROGRESS.md) for verification and acceptance status.

The verified Phase 09 schema and application are prepared for owner acceptance. Real editorial publication requires supplied and manually approved EN, AR and TR versions. The digital card and later-phase functionality retain their separate authorization gates.

Phase 10 adds reviewed GitHub evidence and scheduled synchronization, private inquiries and replies, separate search projections and a localized digital card. The [integration architecture](docs/PHASE_10_INTEGRATIONS.md), [Arabic owner guide](docs/PHASE_10_OWNER_AR.md) and [verification record](PROGRESS.md) document configuration and acceptance evidence. Production scheduling and activation remain part of the authorized operating setup.

Phase 10.1 is the active corrective phase. The owner supplied 334 review descriptions across 15 groups. The remaining 122 audit and system descriptions await source reconciliation while their explicit workflows remain in scope. The [Arabic requirement register](docs/PHASE_10_1_OWNER_TRACEABILITY_AR.md) and [acceptance evidence](docs/PHASE_10_1_ACCEPTANCE.md) track the corrective work. Phase 11 depends on explicit owner acceptance of Phase 10.1.

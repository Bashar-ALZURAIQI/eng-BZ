# Information architecture

The seven primary groups are fixed. Phase 02 implements each locale-prefixed page for EN, AR, and TR, with `/en` as the English base. All pages share the localized header and footer. The language switch preserves the current public route and canonical project slug.

Phase 09 adds standalone professional, academic and skills destinations linked from About. Journey links to its Gallery. Credentials and Research lists link to localized details by slug. All seven primary groups keep the approved order. The owner workspace contains portfolio composition, saved-revision preview and content readiness.

| Group       | Planned pages and nested content                                                                                                                                                                                                                                                                           |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home        | Introduction, approved portrait, university, work and contact actions, selected projects, skills, education, credentials, research, leadership, activity and professional footer.                                                                                                                          |
| About       | Professional bio, academic background, skills and objectives, languages, Interactive Skills Map.                                                                                                                                                                                                           |
| Projects    | Filterable engineering portfolio, featured projects, status, case studies, GitHub evidence and Labs. Detail records capture problem, solution, contribution, technology, architecture, diagrams, media, process, testing, results, demo, related research/credentials/skills, limitations and future work. |
| Research    | Interests, proposals, experiments, ongoing and completed work, papers, innovation, collaborations, publications, articles and relevant conferences. Label each maturity and publication state explicitly.                                                                                                  |
| Credentials | Certifications, awards, honors, achievements and training. Filter by category, institution and date. Show verification links, IDs, previews and downloads only when allowed.                                                                                                                               |
| Journey     | Timeline across education, work, technical development, leadership, service, organizations, conferences, seminars and milestones. Include gallery, year/category/organization filters, and optional approved city-level locations.                                                                         |
| Contact     | Professional links, inquiry categories, spam-protected form, configurable business card, QR and approved vCard.                                                                                                                                                                                            |

Audience routes `/professional`, `/academic`, `/card`, `/labs`, and `/skills` reuse the same reviewed records. Project, research, article, and credential details use stable slugs. Private CV and `/admin` routes use authenticated or restricted delivery. Canonicals prevent duplicate indexing across audience views.

The development-only design showcase at `/en/design` is not part of the public information architecture. It returns 404 in production, is excluded from navigation and indexing, and exists only to review the Phase 01 design system.

Phase 03.2 applies the owner-approved signature hybrid to the seven public groups. The homepage keeps the Concept B cinematic identity and adds a compact explore index that links to the six internal groups. Internal pages use Concept A editorial hierarchy and Concept C navigation clarity. The development-only `/[locale]/design-review` route preserves the original A, B and C concepts and the typography comparison; it is noindex, absent from navigation and returns 404 in production.

Phase 02 shows the approved professional identity and contact methods. Other editorial records appear only after they pass the three-language publication gate. A project detail URL requires a public case study. The all-locale development content showcase and demonstration case study are outside production navigation and return 404 in production.

Phase 03.3 replaces the earlier homepage directory with content discovery. Home leads with the identity and a compact About overview that relates biography and education. Its project, expertise, research, credential and Journey previews render only when approved records exist, followed by Contact and the shared footer.

About groups biography, education and interests. Projects pairs search with adaptive summaries, technology tags, verification and approved links. Research distinguishes interests, proposals, experiments, ongoing work, completed work and published output. Credentials presents the type, issuer, date and authorized verification link. Journey orders records by start year and keeps category, organization and year filters. Contact groups inquiry categories and verified channels. Each empty editorial route retains its address and offers a relevant next step.

The development-only `/[locale]/design-layout` route compares real templates at 0, 1, 3, 12 and 75 records in each language. The review state is visibly marked fictional, excluded from navigation and indexing, and returns 404 in production.

## Phase 09 secondary routes

The existing About group links to `/[locale]/professional`,
`/[locale]/academic` and `/[locale]/skills`. Journey links to
`/[locale]/journey/gallery`. Published credential and research records
have exact-locale details at `/[locale]/credentials/[slug]` and
`/[locale]/research/[slug]`. The seven primary navigation groups are retained.

Audience selection and content readiness are under the authenticated,
active-owner AAL2 admin area at `/[locale]/owner/admin/portfolio` and
`/[locale]/owner/admin/portfolio/inventory`. The private portrait preview
route accepts the professional and academic page names within the existing
draft-revision URL contract.

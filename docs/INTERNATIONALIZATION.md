# Internationalization

Use typed English, Arabic and Turkish dictionaries. The default local route redirects to `/en`. `/ar` sets document `dir="rtl"`, and each page sets the correct `lang`. Switch languages using ordinary links with localized labels and current-page semantics. Use logical CSS properties and locally available typography.

Public typography is locale-aware. Arabic headings use Cairo and Arabic body and interface use Tajawal; English and Turkish headings use Space Grotesk and body and interface use Plus Jakarta Sans. Semantic tokens switch the heading and body families under `[lang="ar"]`, so components do not duplicate layout per script. Arabic also overrides display line height and clears Latin tracking and uppercase transforms. English and Turkish load the Latin Extended subsets needed for Turkish diacritics. The previous Manrope and IBM Plex Sans Arabic faces remain only in the development comparison and future appearance settings.

Motion preference and development-preview labels are manually maintained interface strings in EN, AR and TR. The device preference persists across locale changes. The layer uses logical CSS positions for Arabic and keeps decorative code and binary fragments LTR.

Editorial content uses one canonical ID with English, Arabic, and Turkish versions. The owner enters every version manually. Each version has independent draft fields, a revision and a review tied to that revision. A record can remain incomplete in draft. All mandatory fields in all three versions must be complete and approved before publication in any language. Public Arabic and Turkish routes use only their exact approved version.

Keep dates, IDs, asset references, links and technical metadata in shared fields. Format dates and numbers for the requested locale. Review localized headings, text wraps, Arabic direction and type, code direction, and table overflow. Localized metadata and the future CV Studio select the requested approved version.

The Phase 06 owner editor provides independent EN, AR, and TR editing and preview, with Arabic direction scoped to its selected record language. Shared fields appear once. The database verifies completeness and current-revision approval before publishing all three owner-manual versions together. Automatic translation, AI translation, translation providers, and machine fallback are outside the content architecture. The separately approved Ask Bashar AI feature continues to use the approved public-content boundary.

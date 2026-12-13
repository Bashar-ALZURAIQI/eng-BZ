# Phase 10.1 acceptance

- Desktop at 1024, 1280, 1440 and 1920 pixels. Scroll each region independently. Check the header, scroll chaining, viewport resize and focus visibility.
- Mobile at 360, 390 and 768 pixels. Open and dismiss the drawer with the keyboard, check focus return and ensure background scrolling is locked.
- Exercise English, Arabic and Turkish in both themes. Check menu filtering, current location, drawer destinations and unintended horizontal overflow.
- Use local synthetic fixtures for authorization and native browser evidence. Capture filtered before/after evidence without session details or credentials.

Authenticated Chromium verified independent scrolling and modal navigation at the seven listed widths. The settings workspace passed 84 combinations covering each width in English, Arabic and Turkish with light, dark, and both system color preferences. Thirteen before/after Arabic desktop screenshot pairs were captured from the isolated local review environments. Acceptance of the broader corrective phase requires workflow evidence for each reconciled owner requirement.

## Native functional evidence

The local owner fixture verified dashboard Storage, inbox and GitHub panels, content table and cards, and Turkish slug suggestion. Uploading a PNG from Portrait Studio used the authenticated Vault endpoint, then owner review created a private WebP whose image decoded in Chromium. An anonymous derivative request returned 403. The preserved synthetic WebP also returned 200. The specific failed preview from the manual review remains open because it was not reproduced with either fixture.

## CV export evidence

The DOCX endpoint requires a live AAL2 owner session and an approved version of a non-archived profile. It generates an editable Office document on demand without registering it as a public or shared asset. Chromium downloaded and unpacked the approved synthetic CV, checked the filename and MIME, and confirmed anonymous access returned 403. Package tests inspect all six templates in English, Arabic and Turkish, including RTL runs and excluded sections. PDF print uses the same private attested PDF with inline delivery. A full design and print-device review remains open.

## Contact workflow evidence

Native Chromium verified the inbox folders and detail layout, owner-only priority and follow-up metadata, an internal note, reply template insertion, and reversible spam classification. Database replay verified the AAL1 denial, revision mismatch, omission of notes from the list and restoration of the replied state. Native migration 67 was applied after an exact local dry-run. The personal hosted ledger was not changed during this increment.

## Vault, Card Studio and CV gallery evidence

Native Chromium verified that switching between Vault list and grid preserves the active filter. An authorized thumbnail decoded and an anonymous request returned 403. Keyboard selection changed the Card Studio variant. The six CV previews rendered through the actual template renderer, and selecting the academic preview populated the profile creation form.

## Audit search evidence

Native Chromium verified the entity and identifier filters across two pages of disposable events, preservation of the search across navigation, and rejection of a reversed UTC date range. SQL replay verified the metadata-only projection, exact inclusive UTC dates, literal search terms, bounded page size and authorization denials. Migration 68 was applied to the isolated native stack. Chromium also expanded event details and fetched the two-event JSON attachment from the filtered page. The attachment omitted history snapshots and IP hashes. Anonymous export returned 403. Further localization, local timestamps and outcome reporting are open.

## SEO Studio evidence

Native Chromium verified the page selection, the search and social previews, decoding of the approved local image, Arabic RTL and the disabled indexing indicator. The preview uses the public title template and shows language-alternative paths. The duplicate title or description warning reads the working draft. These changes do not modify publication controls or activate indexing.

## System Control Center evidence

Native Chromium verified the four shortcuts to existing protected tools, navigation to the owner audit page, the actual maintenance setting read, and explicit contact transport configuration. This increment covers the center's navigation and these live observations. The backup, recovery, notification and remaining service workflows are open.

## Organization relationships

Native Chromium found a synthetic organization by its identifier and opened the related canonical education record in the protected editorial workspace. Database replay verified that a saved relationship and its removal in an unpublished draft are reported separately, and that AAL1 and revoked sessions receive no relationship projection. Migration 69 was applied to the isolated native stack. Organization logo editing remains open.

## Administration sign-in and Security Center

Native Chromium completed synthetic password and TOTP verification, confirmed the AAL1 session was denied, and reached the localized dashboard with the verification notice. It followed the existing Security URL into the protected workspace and returned through the dashboard action. The dashboard exposes a localized link to the public site. The earlier interactive preview retains its original flow.

# Phase 10.1 acceptance

- Desktop at 1024, 1280, 1440 and 1920 pixels. Scroll each region independently. Check the header, scroll chaining, viewport resize and focus visibility.
- Mobile at 360, 390 and 768 pixels. Open and dismiss the drawer with the keyboard, check focus return and ensure background scrolling is locked.
- Exercise English, Arabic and Turkish in both themes. Check menu filtering, current location, drawer destinations and unintended horizontal overflow.
- Use local synthetic fixtures for authorization and native browser evidence. Capture filtered before/after evidence without session details or credentials.

Authenticated Chromium verified the workspace shell at all seven listed widths in English, Arabic and Turkish. The local baseline and revised overview were captured. Additional module, theme and workflow evidence is pending. Acceptance of the broader corrective phase requires evidence for each reconciled owner requirement.

## Native functional evidence

The local owner fixture verified dashboard Storage, inbox and GitHub panels, content table and cards, and Turkish slug suggestion. Uploading a PNG from Portrait Studio used the authenticated Vault endpoint, then owner review created a private WebP whose image decoded in Chromium. An anonymous derivative request returned 403. The preserved synthetic WebP also returned 200. The specific failed preview from the manual review remains open because it was not reproduced with either fixture.

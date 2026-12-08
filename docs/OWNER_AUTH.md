# Owner authentication and security

Phase 05 builds on the owner-accepted Phase 04 foundation and Phase 03.3 visual baseline. The current authorization covers implementation and isolated synthetic verification. Real identity provisioning, provider setting changes that affect access, and Phase 06 require owner involvement or authorization as applicable.

## Implementation sequence

1. Add a trusted live-session and assurance boundary to the existing owner allowlist. Retest every existing publication and Storage flow.
2. Add server-only SSR cookie sessions and localized owner routes, actions and session-status API.
3. Add provider TOTP, fresh-factor checks for security changes, supported revocation controls and minimal security activity.
4. Run focused database, Auth, API, browser, accessibility and regression tests. Preview and verify the hosted migration with the isolated profile. Record cleanup and remaining operator actions.

## Threat model and gates

| Threat                                  | Control                                                                                                                                           | Verification gate                                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Stolen or replayed session              | HTTPS with HttpOnly cookies, verified Auth identity, live session row, active owner, AAL2 for private data and publishing                         | Anonymous, expired, revoked, AAL1 and AAL2 cases through pages, API and real Data API/Storage            |
| Role escalation                         | Explicit allowlist keyed by immutable Auth UUID, fixed role and active flag, trusted provisioning and restricted identity writes                  | Unrelated users, reserved role, edited metadata, disabled/deleted identity and direct RLS/RPC tests      |
| Untrusted input and cross-site requests | Validated bounded input, exact trusted origin, fixed internal destinations, scoped CSP, React escaping, parameterized SQL                         | Direct request denials, redirect and rendering regressions                                               |
| Credential abuse or owner lockout       | Supabase password and MFA controls, generic errors, verified TOTP enrollment and supported recovery                                               | Provider throttling and recovery dependencies checked with synthetic identities or listed as outstanding |
| Private data disclosure                 | Explicit publication and visibility, private no-store owner responses, derivative-only delivery, no sensitive logging and private default Storage | Anonymous snapshots, RSC/API/cache checks, signed-link expiry and withdrawal review                      |
| Activity forgery or overcollection      | Trusted actor attribution, constrained event values and sanitized recent activity                                                                 | Direct read/write denials and event-field verification                                                   |

## Requirement mapping

- `AUTH-01` covers trusted identity, owner authorization, assurance, session revocation, reauthentication and the Security Center.
- `PRIV-01` and `PRIV-02` cover the existing visibility and publication boundary, private Storage, cache controls and negative checks.
- The existing localization, publication, portrait, appearance, deployment and owner handoff requirements remain in the [traceability matrix](REQUIREMENTS_TRACEABILITY.md).

## Acceptance checklist

- [ ] Verify native Supabase Auth, MFA, expiration, revocation, direct Data API, RPC and Storage in the isolated local runtime and authorized hosted project.
- [ ] Verify localized EN, AR and TR screens, desktop and mobile, accessibility, motion and all public route regressions.
- [ ] Verify migration parity, security checks, advisor findings, synthetic cleanup, final CI and clean Git parity.
- [ ] Review actual owner provisioning and recovery prerequisites before activating the real identity.

Reference guidance for SSR sessions, MFA, the application boundary and request protections is maintained by [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs), [Supabase TOTP](https://supabase.com/docs/guides/auth/auth-mfa/totp), [Next.js authentication](https://nextjs.org/docs/app/guides/authentication), [Next.js CSP](https://nextjs.org/docs/app/guides/content-security-policy) and [OWASP CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

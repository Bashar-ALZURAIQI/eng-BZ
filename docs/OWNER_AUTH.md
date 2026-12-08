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

- [x] Verify native and hosted password Auth, TOTP, revocation, Data API, RPC and Storage with fictional identities. Verify expired and malformed sessions locally.
- [x] Verify localized EN, AR and TR screens, desktop and mobile, accessibility, motion and all public route regressions.
- [x] Verify migration parity, security checks, Advisor findings and hosted synthetic cleanup. GitHub Quality and parity are confirmed against the final published revision during handoff.
- [ ] Review actual owner provisioning and recovery prerequisites before activating the real identity.

## Runtime and sessions

The server-only SSR client uses the public project key with the current user's own Supabase session. Public data uses the existing anonymous reader. Trusted provisioning uses the isolated project operator platform and has no runtime service-role client. The app verifies the current identity with Auth and the live owner context through PostgreSQL. The database joins the immutable Auth UUID and session UUID to the active allowlist and accepts AAL2 for either publication or private records. AAL1 can open the authenticator challenge and complete first-time setup. The native provider validates token signatures and expiration before requests reach PostgREST or Storage.

Owner routes and the status API return `private, no-store`, and owner HTML gets a fresh script nonce. The two shared, static theme and motion bootstraps have explicit CSP hashes. Cookie values stay in the server-only SSR flow with HttpOnly, SameSite=Lax and Secure on HTTPS. The isolated synthetic loopback runtime has its own explicit environment switch for HTTP. Navigation and authentication continue within the fixed owner URL paths. The app has no externally supplied authentication callback or redirect destination. The owner workspace and its API stay available only when the owner-auth environment is explicitly enabled.

Local sign-out revokes the current session. The Security Center uses fresh TOTP for revoking other sessions, global sign-out, password change and backup-factor management. The application checks whether the affected Auth session remains live for every privileged boundary. Previously issued JWTs still reach provider endpoints until provider expiry where the endpoint lacks the live check. Existing signed file URLs are bearer credentials for their own short delivery lifetime and do not inherit login revocation. Support access is limited to the current verified session and direct revocation controls. A device inventory needs a supported, scoped data source.

## Account setup and recovery

1. Confirm the approved isolated project and the recovery channel before acting on a real identity. The owner verifies that they can independently access their project administration account and receive an identity recovery message at the agreed channel. Verify recovery delivery safely before setting an account-wide secure-password-change policy that requires email.
2. Public registration is disabled on the approved hosted project. Email sign-in and synthetic TOTP were verified. Supabase's built-in mail provider restricts delivery and has a low project-wide quota. Test it with an authorized address before depending on it. Use a generated unique password with at least 14 characters stored in the owner's password manager.
3. Create or invite the one real owner through trusted Supabase Auth administration. Review the Auth user's immutable UUID, then provision the matching active `app.owner_account` row as the isolated project operator. Choose the locale at `/en/owner/sign-in`, `/ar/owner/sign-in` or `/tr/owner/sign-in` and enroll the first TOTP factor. Enter the six-digit code to complete the first sign-in. Add a verified backup on a separately controlled device and test access through both devices.
4. Protect the primary factor from removal in the application. A verified primary factor can authorize removing a backup. When the primary is lost, use the verified backup and the trusted project operator to review removal of the lost factor. If all factors are lost, verify the owner's identity out of band, revoke active sessions, and use the provider's trusted administrative factor controls. Confirm password recovery delivery separately when needed, then enroll replacement factors and verify both before closing the incident. The application issues no factor-bypass or recovery codes.

Supabase Auth applies provider-side quotas to token requests and MFA challenges. The managed project returned HTTP 429 on the 33rd request in a bounded synthetic invalid-password check. The isolated native runtime denied all 36 test attempts without returning 429. Traffic through the server uses its egress IP for the provider's limits. Forwarding end-user IPs would require an enabled provider setting and a secret project key. The SSR client uses only the public key. Leaked-password detection is limited by the current Free plan. Require a generated unique password and verification through two independent factors before enablement. Future deployment gates include HTTPS, HSTS, ingress throttling and connectivity evaluation. [Supabase Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits).

## Security activity and notification contract

Supabase provides authoritative security events. The activity RPC returns only selected event codes and UTC timestamps, gated by the live AAL2 owner and scoped to that identity. It can be empty when database Auth audit storage is disabled. App-observed failed sign-ins and authorization denials emit static event codes without identifiers or credentials. The database publication audit retains its trusted actor from `app.current_account_id()`. A future notification consumer can receive the stable event code and timestamp and resolve an approved delivery target from separately secured owner settings. Email delivery requires a verified provider and owner approval.

Reference guidance for SSR sessions, MFA, the application boundary and request protections is maintained by [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs), [Supabase TOTP](https://supabase.com/docs/guides/auth/auth-mfa/totp), [Next.js authentication](https://nextjs.org/docs/app/guides/authentication), [Next.js CSP](https://nextjs.org/docs/app/guides/content-security-policy) and [OWASP CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

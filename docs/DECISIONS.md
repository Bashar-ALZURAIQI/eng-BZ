# Architectural decisions

| Decision                                              | Rationale                                                                                                                                                      |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ADR-001 Public GitHub source on `main`                | Owner-approved configuration. Source review, Git hooks and automated scans protect publication. Personal records stay in protected services.                   |
| ADR-002 Single Next.js App Router application         | Server-first routes and small modules keep the foundation maintainable. Tailwind and CSS expose centralized design tokens.                                     |
| ADR-003 Explicit locale routes and typed dictionaries | Predictable static routes with correct document direction and a small dependency surface.                                                                      |
| ADR-004 Supabase deferred to Phase 04                 | A verified personal account and dedicated project are the required migration boundary. No live data is needed for the preview.                                 |
| ADR-005 Publication and access are independent        | Each public surface consumes approved projections and derivatives. Restrict originals at the application and persistence boundaries.                           |
| ADR-006 Static portrait placeholder                   | The original portrait is pending, so the layout is represented by a decorative brand emblem and a typed future presentation contract.                          |
| ADR-007 Node Test Runner and HTTP smoke initially     | The preview is static and lightweight. Introduce browser automation with interactive workflows.                                                                |
| ADR-008 Pin currently compatible lint tools           | Next's lint dependencies currently constrain the ESLint major. ESLint 9 is deprecated and its compatible replacement should be revisited with a config update. |

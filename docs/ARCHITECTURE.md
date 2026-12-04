# Architecture

Use one Next.js App Router application with TypeScript strict mode, React server components by default, and Tailwind CSS backed by shared theme tokens. Keep routes and rendering in `src/app`, components in `src/components`, and framework-light policy and presentation contracts in `src/lib`. Phase 00 renders English, Arabic and Turkish from typed dictionaries and approved public identity data.

As application features arrive, put authorization, publication policy, validation, and persistence at server boundaries. Route handlers and server actions share the same policy decisions. Public routes read minimal, explicitly allowed projections. Admin writes resolve the verified owner and required session assurance before persistence. Design input schemas with Zod or an equivalent when write surfaces are implemented.

Separate provider boundaries for auth and storage, GitHub imports, email, PDF rendering, and AI retrieval. Keep private credentials inside server adapters and use synthetic fixtures for tests. PostgreSQL and private storage become available after the isolation gate in Phase 04. Use transactions for publication, share redemption, and mutations with audit events. Consider Realtime only for a demonstrated authenticated workflow.

Keep ordinary content, translations, settings, and audience selections editable without redeployment. Use validated feature flags and section ordering. Structural changes use explicit code and migration review.

References for the foundation: [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [Next.js locale routing](https://nextjs.org/docs/app/guides/internationalization), [Tailwind with Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs).

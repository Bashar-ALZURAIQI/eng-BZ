# eng.BZ

An engineering portfolio and digital platform for projects, research, credentials, and an owner-managed publishing workflow. Phase 02 adds seven public sections in English, Arabic RTL, and Turkish, using the original vector identity, semantic themes, and branded portrait placeholder.

## Local setup

Use Node.js 24 and npm. Run `npm ci`, enable the Git hooks with `git config --local core.hooksPath .githooks`, then run `npm run dev`. Open [localhost:3000](http://localhost:3000), which redirects to English. Arabic is at `/ar` and Turkish at `/tr`. The preview runs without environment configuration. In development, `/en/design` shows design components and `/en/design-content` shows fictional editorial records. Production responds with 404 for those routes.

Run `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run build`, and `npm run test:smoke`. The browser suite runs with `npm run test:browser` after installing Chromium. See [testing](docs/TESTING.md) for the full workflow.

The canonical source is [Bashar-ALZURAIQI/eng-BZ](https://github.com/Bashar-ALZURAIQI/eng-BZ), public on `main`. See [SECURITY.md](SECURITY.md) before contributing. See [PROGRESS.md](PROGRESS.md), [ROADMAP.md](ROADMAP.md), and the [requirements index](docs/REQUIREMENTS.md) for project status.

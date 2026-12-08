# eng.BZ

An engineering portfolio and digital platform with seven public sections in English, Arabic RTL, and Turkish. The Living Engineering Environment adds configurable background layers, accessible motion preferences, and a cinematic stage for the branded portrait placeholder. The public site uses the owner-approved signature hybrid and locally served Cairo, Tajawal, Space Grotesk and Plus Jakarta Sans typography.

## Local setup

Use Node.js 24 and npm. Run `npm ci`, enable the Git hooks with `git config --local core.hooksPath .githooks`, then run `npm run dev`. Open [localhost:3000](http://localhost:3000), which redirects to English. Arabic is at `/ar` and Turkish at `/tr`. The preview runs without environment configuration. Development routes include the component inventory at `/en/design`, fictional editorial records at `/en/design-content`, the live motion playground at `/en/design-motion`, the concept comparison at `/en/design-review` and the adaptive content preview at `/en/design-layout`. Production responds with 404 for those routes. [Motion settings and architecture](docs/MOTION_SYSTEM.md).

Run `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm run build`, and `npm run test:smoke`. The browser suite runs with `npm run test:browser` after installing Chromium. See [testing](docs/TESTING.md) for the full workflow.

Owner sign-in starts at `/en/owner/sign-in`, `/ar/owner/sign-in` or `/tr/owner/sign-in`. The ordinary local preview keeps owner authentication disabled. The isolated production-build Auth exercise and real owner activation steps are in the [owner authentication guide](docs/OWNER_AUTH.md).

The canonical source is [Bashar-ALZURAIQI/eng-BZ](https://github.com/Bashar-ALZURAIQI/eng-BZ), public on `main`. See [SECURITY.md](SECURITY.md) before contributing. See [PROGRESS.md](PROGRESS.md), [ROADMAP.md](ROADMAP.md), and the [requirements index](docs/REQUIREMENTS.md) for project status.

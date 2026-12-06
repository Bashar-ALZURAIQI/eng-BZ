# eng.BZ engineering workflow

Read this file, [PROGRESS.md](PROGRESS.md), and relevant requirement IDs before editing. Inspect Git status and preserve other contributors' work. Codex leads implementation. Coordinate other agents through separate branches or worktrees and avoid concurrent edits to the same files.

The canonical repository is [Bashar-ALZURAIQI/eng-BZ](https://github.com/Bashar-ALZURAIQI/eng-BZ), public, with `main` as the default branch. Use small tested Conventional Commits in English. Review the complete staged diff, including metadata, and run the security checks in [SECURITY.md](SECURITY.md) before every commit and push. Push tested increments to the verified repository. Use fast-forward operations and preserve existing history. Keep `PROGRESS.md` and traceability evidence current. Report results to the owner in Arabic.

Work only in the authorized phase. Phase 03.3 is visually accepted and closed. Phase 04 establishes the isolated Supabase, PostgreSQL and design-configuration foundation, including typed appearance contracts and local migrations. Phase 05 begins only after Phase 04 verification and explicit owner authorization. The owner enters editorial translations manually in English, Arabic, and Turkish. Publish only complete, reviewed language versions. For every Supabase operation, follow [the isolation gate](docs/SUPABASE_ISOLATION.md).

## Agent handoff protocol

Both Codex and OpenCode read [HANDOFF.md](HANDOFF.md) before editing and update it after meaningful tasks and before stopping. Record the phase, active agent, last verified commit, remote status, completed and pending work, modified files, executed commands with actual outcomes, blockers, next action, and whether the working tree is clean and pushed. Only one agent may edit the same working tree at a time; coordinate through separate branches or worktrees and avoid concurrent edits to the same files. Never place secrets, private records, credentials, original prompts or sensitive local paths in `HANDOFF.md`.

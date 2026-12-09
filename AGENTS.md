# eng.BZ engineering workflow

Read this file, [PROGRESS.md](PROGRESS.md), and relevant requirement IDs before editing. Inspect Git status and preserve other contributors' work. Codex leads implementation. Coordinate other agents through separate branches or worktrees and avoid concurrent edits to the same files.

The canonical repository is [Bashar-ALZURAIQI/eng-BZ](https://github.com/Bashar-ALZURAIQI/eng-BZ), public, with `main` as the default branch. Use small tested Conventional Commits in English. Review the complete staged diff, including metadata, and run the security checks in [SECURITY.md](SECURITY.md) before every commit and push. Push tested increments to the verified repository. Use fast-forward operations and preserve existing history. Keep `PROGRESS.md` and traceability evidence current. Report results to the owner in Arabic.

Work only in the authorized phase. The owner accepted the Phase 03.3 design and Phase 05 technical implementation and authorized Phase 06 and its corrective Phase 06.1. Complete supported Phase 06 runtime consumers and document deferred settings without beginning Phase 07. Real owner activation requires a separate secure operation with the owner. Phase 07 requires explicit authorization. The owner enters editorial translations manually in English, Arabic, and Turkish. Publish only complete, reviewed language versions. Follow [the isolation gate](docs/SUPABASE_ISOLATION.md) for every Supabase operation.

## Agent handoff protocol

Both Codex and OpenCode read [HANDOFF.md](HANDOFF.md) before editing and update it after meaningful tasks and before stopping. Record the phase, active agent, last verified commit, remote status, completed and pending work, modified files, executed commands with actual outcomes, blockers, next action, and whether the working tree is clean and pushed. Only one agent may edit the same working tree at a time; coordinate through separate branches or worktrees and avoid concurrent edits to the same files. Never place secrets, private records, credentials, original prompts or sensitive local paths in `HANDOFF.md`.

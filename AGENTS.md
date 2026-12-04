# eng.BZ engineering workflow

Read this file, [PROGRESS.md](PROGRESS.md), and relevant requirement IDs before editing. Inspect Git status and preserve other contributors' work. Codex leads implementation. Coordinate other agents through separate branches or worktrees and avoid concurrent edits to the same files.

The canonical repository is [Bashar-ALZURAIQI/eng-BZ](https://github.com/Bashar-ALZURAIQI/eng-BZ), public, with `main` as the default branch. Use small tested Conventional Commits in English. Review the complete staged diff, including metadata, and run the security checks in [SECURITY.md](SECURITY.md) before every commit and push. Push tested increments to the verified repository. Use fast-forward operations and preserve existing history. Keep `PROGRESS.md` and traceability evidence current. Report results to the owner in Arabic.

Work only in the authorized phase. Phase 00 covers documentation, source publication controls, and the local application foundation. All Supabase remote operations are outside Phase 00. See [docs/SUPABASE_ISOLATION.md](docs/SUPABASE_ISOLATION.md).

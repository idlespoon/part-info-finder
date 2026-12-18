# Pull request conflict resolution — Build 0.2.6

**Date:** 2026-12-18  
**Base:** `origin/main` at `c1e1719`  
**This DevOps agent did not rebase, merge, or rewrite another agent's branch.** After Founder approval, PR #13 was closed. The MVP agent is authorized to resolve PR #15 in the MVP worktree.

## Current state

| PR | Branch | GitHub state | Merge tree conflict |
|----|--------|--------------|---------------------|
| #13 | `docs/build-0.2.1-report` at `53e2bc3` | `CLOSED` after Founder approval | `docs/CI_CD.md` at close time |
| #15 | `feature/mvp-0.3.1` at `4e743f2` | `OPEN`, `CONFLICTING`, `DIRTY` | `docs/CI_CD.md` |
| #14 | `feature/devops-0.2.1` | `MERGED` | Already on `main` |

Both open pull requests share commit `53e2bc3`. That commit is already contained in the PR #14 merge.

The local MVP worktree is `feature/mvp-0.3.1` and was not modified. At audit time it was ahead of `origin/feature/mvp-0.3.1` by one local commit, `da3318c`. Remote conflict analysis used `origin/feature/mvp-0.3.1`.

## PR #13

### Files in the pull request

- `README.md`
- `docs/BUILD_0.2.1_REPORT.md`
- `docs/CI_CD.md`

### Conflicting files

- `docs/CI_CD.md` only

`README.md` on `main` already matches PR #13. `docs/BUILD_0.2.1_REPORT.md` is the same blob on `main` and on the PR branch.

### Conflicting commits

- Merge base with current `main`: `3281a836b318c6effe4e9bb193683d4b32e4a681`
- PR commit: `53e2bc3119d265eb089bb4762dcf97da5ae12828`
- `main` side: PR #14 merge `c1e1719`, which already contains `53e2bc3` plus later DevOps CI documentation

### Already merged into main

The useful content of PR #13 is already on `main` through PR #14:

- Public repository CI verification
- Ruleset `Protect main`
- `docs/BUILD_0.2.1_REPORT.md`

### Still required

Nothing from PR #13 is still required for integration. Later DevOps documentation on `main` is more current than the PR #13 `docs/CI_CD.md` text.

### Should be discarded

The PR #13 version of `docs/CI_CD.md` should not overwrite `main`. It is an older snapshot and would drop later CI, Dependabot, and ruleset notes.

### Recommended resolution

PR #13 was closed after Founder approval. It was not merged. `docs/build-0.2.1-report` was not rewritten.

## PR #15

### Files in the pull request

MVP application, tests, and documentation, plus the same three docs files as PR #13. The GitHub file list is the MVP 0.3.2/0.3.3 set, including Clerk, persistence, admin routes, and `partinfo-finder` source.

### Conflicting files

- `docs/CI_CD.md` only

Other overlapping files auto-merged in a dry merge against current `main`:

- `README.md` is already identical
- `docs/BUILD_0.2.1_REPORT.md` is already identical

PR #15 also changes files that `main` did not change:

- `.github/workflows/ci.yml` — Next.js job Node `20` to `24`
- `.gitignore` — Vercel, env, and Clerk local ignores

Those are still required MVP changes, not current conflicts.

### Conflicting commits

- Merge base: `3281a836b318c6effe4e9bb193683d4b32e4a681`
- Shared docs commit: `53e2bc3`
- Later MVP commits still required: `4085262`, `7215a0c`, `1099580`, `4e743f2`
- Current remote HEAD: `4e743f2`

### Already merged into main

The PR #13 docs payload is already on `main`. DevOps CI and QA files from PR #14 are also on `main`. PR #15 does not need to reintroduce those DevOps files.

### Still required

Keep the MVP application, tests, and MVP documentation. Keep the Node 24 CI bump if the Founder still wants CI to match the Vercel Node 24 runtime. Keep the extra ignore rules.

### Should be discarded

Discard the stale PR #15 `docs/CI_CD.md` text from `53e2bc3`. Keep the current `main` CI document, then add a short MVP note after rebase if needed.

Do not discard Clerk, persistence, auth, or buyer-flow source to resolve the docs conflict.

### Recommended resolution

1. PR #13 is closed.
2. The MVP agent is authorized to rebase or merge `origin/main` into `feature/mvp-0.3.1` in the MVP worktree only.
3. Resolve `docs/CI_CD.md` by keeping `main` and re-applying any still-needed MVP CI note.
4. Re-run required checks.
5. Do not merge PR #15 to `main` until the Founder separately authorizes both the application merge and the production consequence of that merge.

This DevOps agent must not perform that rebase.

## Integration order

1. Preserve current production and rollback candidates. No merge to `main` from this agent.
2. PR #13 is closed.
3. The MVP agent is authorized to resolve PR #15 against current `main`.
4. Review PR #15 as an application release, not as a docs-only update.
5. If PR #15 is later merged, Vercel will deploy `main` to production automatically. The Founder chose to keep that automatic deployment behavior.

Do not merge failing Dependabot pull requests as part of this conflict work.

# Build 0.2.5 Report — Dependabot Policy and Least-Privilege Monitoring

**Date:** 2026-12-18  
**Worktree:** `D:\Program Files (x86)\Grok\Projects\Big Business\partintel-devops`  
**Branch:** `feature/devops-0.2.1`

Build 0.2.5 records a Dependabot policy for the failing major updates found in 0.2.4 and documents the remaining local operations that still need a live founder action.

## Implemented

- Hold TypeScript 7, ESLint majors, typescript-eslint majors, and eslint-config-next majors in `.github/dependabot.yml`
- Group `react`, `react-dom`, and matching React type packages in `/partinfo-finder`
- Document the Dependabot policy
- Document n8n remount and read-only GitHub token steps without executing them
- Keep merge, deploy, paid AI, autonomous code changes, schedules, and public webhooks disabled

## Verification

| Check | Result |
|-------|--------|
| QA typecheck | Passed |
| QA lint | Passed |
| QA tests | `33 passed, 0 failed` |
| CI workflow validation | Passed |

## Not executed

- Merge of PR #14
- Production deploy
- n8n remount / container recreate
- GitHub credential replacement or revocation
- TypeScript 7 upgrade
- Paid AI or Cursor Cloud Agent calls

## Founder actions still required for the remaining ops items

1. Remount local n8n from the DevOps compose file when Supplier work can pause
2. Create and switch to a fine-grained read-only GitHub token, then retire the broader login
3. Review and merge PR #14 when ready

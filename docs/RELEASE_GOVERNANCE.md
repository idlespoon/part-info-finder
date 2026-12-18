# Release governance — Build 0.2.6

The Founder retains final approval authority. This procedure does not authorize autonomous coding, merge, or deploy.

## Current deployment fact

Vercel project `part-info-finder-vercel` uses production branch `main`. A merge to `main` automatically creates a production deployment and can update `https://partinfo.work`. That happened after PR #14.

GitHub Actions workflows do not deploy. The risk is Vercel Git integration, not a workflow job.

## Required stages

1. **Feature branch development.** Work stays on the owning worktree and branch. Other agents' worktrees are not modified.
2. **Automated tests.** Required checks must pass: QA foundation, Automation unit tests, Next.js application, Dependency security scanning, and Secret and workflow controls.
3. **Pull request review.** The pull request must be open, not draft, and `MERGEABLE`. `CONFLICTING` pull requests are blocked.
4. **Founder approval.** Merge-ready is not merge-authorized.
5. **Integration into main.** Only the Founder, or a person the Founder names, merges to `main`.
6. **Vercel preview validation.** Preview deployments stay behind Vercel Authentication. Preview success does not authorize production.
7. **Production deployment authorization.** Because `main` currently deploys to production automatically, this authorization must happen **before** the `main` merge, or Vercel settings must first be changed so production is no longer automatic.
8. **Post-deployment verification.** Confirm deployment ID, target `production`, Git commit, aliases, homepage, `/sign-in`, ClerkJS generation, and rollback candidates.
9. **Rollback readiness.** Keep the previous Ready production deployment identified before any approved promotion.

## Automatic production deploys

Automatic production deployment from `main` remains the current configuration:

- PR #14 contained no application source, yet merging it replaced the Core 3 production alias with `main` 0.3.0 / ClerkJS 5.
- Future `main` merges, including a later MVP merge, will publish production.
- Preview protection does not protect the custom domain.

A safer configuration was recommended: keep previews automatic and require a separate Founder promotion for production. The Founder decided to keep automatic production deploys from `main`. Vercel settings were not changed.

Because automatic production deploys remain enabled, Founder approval to merge to `main` is also production-deployment authorization. Stage 7 must be completed before the merge. Stage 8 verification is still required after the automatic deploy.

## Dependency updates

- Do not merge a Dependabot pull request that fails required checks.
- Do not upgrade major dependencies on `main` as a routine update.
- Do not close a security-related pull request without review.
- Failed major updates are dependency-update failures, not stable-application failures, unless `main` itself fails the same check.

## Rollback

If an approved production change fails:

1. Stop further `main` merges.
2. Re-alias `partinfo.work` only after Founder approval.
3. Prefer the last known-good Ready production deployment for the intended application generation.
4. Re-run post-deployment verification.

Current Ready rollback candidates are listed in [PRODUCTION_DEPLOYMENT_AUDIT.md](./PRODUCTION_DEPLOYMENT_AUDIT.md).

## Monitoring and agents

Monitoring remains read-only. Recommended fine-grained permissions are in [GITHUB_INTEGRATION.md](./GITHUB_INTEGRATION.md). The current broader `gh` login was not revoked.

Cursor Cloud Agents stay disabled. n8n stays local and inactive unless the Founder authorizes activation.

## Forbidden without Founder approval

- Merge to `main`
- Production deploy, promote, or rollback
- Vercel project-setting changes
- Closing security pull requests
- Token revocation
- Shared n8n restart or remount
- Paid AI
- Autonomous code modification

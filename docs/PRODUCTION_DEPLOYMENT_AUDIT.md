# Production deployment audit — Build 0.2.6

**Date:** 2026-12-18  
**Domain:** https://partinfo.work  
**Project:** `part-info-finder-vercel`  
**Team:** `my-part-info-6e4fa7f9`  
**This agent did not redeploy, promote, or roll back.**

## Summary

PR #14 was merged to `main` by `idlespoon` at `2026-12-18T19:18:52Z`. The merge commit is `c1e1719b23f9b2af0dcf34f0c3d5b04c1e5a2fbc`. Vercel then created a **production** deployment and aliased `partinfo.work` to it.

| Item | Verified result |
|------|-----------------|
| Deployment ID | `dpl_Ae1wtGV276g8MCFfV8kq2ainaHdr` |
| Environment | `production` |
| Status | Ready |
| Trigger | Production branch `main` after the PR #14 merge |
| Git commit | `c1e1719` |
| Created | 2026-12-18 14:18:55 EST, three seconds after the merge |
| Current aliases | `partinfo.work`, `www.partinfo.work`, project alias, `git-main` alias |
| Unique URL | `https://part-info-finder-vercel-hp65bo866-my-part-info-6e4fa7f9.vercel.app` |

GitHub commit status on `c1e1719` reports Vercel `success` and points at the same deployment ID. The GitHub deployments API still returns no records. Production identity was confirmed from Vercel inspect, alias listing, live HTML, and the `main` commit status.

## Live site

| Check | Result |
|-------|--------|
| `https://partinfo.work` | HTTP 200, `Server: Vercel` |
| `https://www.partinfo.work` | Same production deployment |
| Homepage | Build 0.3.0 buyer home with four identify cards |
| Asset query | `dpl=dpl_Ae1wtGV276g8MCFfV8kq2ainaHdr` |
| `/sign-in` | HTTP 200; Clerk form loaded |
| `/admin` | 404 |
| Clerk auth headers | `X-Clerk-Auth-Status: signed-out` |
| Session cookie | `partintel_sid` issued |
| ClerkJS | `@clerk/clerk-js@5`, runtime `5.128.3` |
| SDK metadata | `@clerk/nextjs` `6.39.12` |
| Outdated ClerkJS message | Not present on this audit of `/sign-in` |

`main` application source is `partinfo-finder` `0.3.0` with `@clerk/nextjs` `^6.36.5`. That matches the live ClerkJS 5 site.

## Whether partinfo.work changed

Yes. Before the merge, MVP documentation recorded Core 3 production `dpl_DCNtn9Hn1FTbt2Hr9A8Bv9ct7tW6`. After the merge, the custom domains moved to the `main` 0.3.0 deployment.

Observed production change:

- Core 3 / ClerkJS 6 routes, including `/admin`, are no longer on the custom domain
- Live sign-in is ClerkJS 5 again
- Live application routes match `main` 0.3.0, including the 404 `/admin` page

## Clerk authentication

Clerk authentication on production changed with the alias move.

| Surface | Production now | Last Core 3 production |
|---------|----------------|------------------------|
| Deployment | `dpl_Ae1wtGV276g8MCFfV8kq2ainaHdr` | `dpl_DCNtn9Hn1FTbt2Hr9A8Bv9ct7tW6` |
| Clerk generation | Core 2 / ClerkJS 5 | Core 3 |
| `/sign-in` | Form loaded in this audit | Documented as the Core 3 repair |
| `/admin` | 404 | Present in that deployment's build output |

This audit did not create a real buyer session. Email sign-in, sign-out, and signed-in RFQ flows were not retested with credentials.

## Rollback readiness

Previous production deployments remain Ready and can be used for rollback after Founder approval:

| Deployment | Status | Role |
|------------|--------|------|
| `dpl_Ae1wtGV276g8MCFfV8kq2ainaHdr` | Ready | Current `main` production |
| `dpl_DCNtn9Hn1FTbt2Hr9A8Bv9ct7tW6` | Ready | Last Core 3 production |
| `dpl_HuEzpmGN3n9Pw4CNCoaMGCJJy3NM` | Ready | Earlier 0.3.2 production |

`*.vercel.app` URLs for protected deployments redirect to Vercel Authentication. Custom-domain production remains public.

## Comparison with the documented MVP release

| Item | Documented MVP 0.3.4 target | Current production |
|------|-----------------------------|--------------------|
| Source | `feature/mvp-0.3.1` / 0.3.4 local | `main` `c1e1719` / app 0.3.0 |
| Clerk | Core 3 / `@clerk/nextjs` 7.15.3 | Core 2 / ClerkJS 5 |
| `/admin` | Present on feature branch | 404 |
| Promotion of 0.3.4 | Not approved | Not performed |
| Production follows `main` | Yes | Confirmed |

MVP docs written after the merge already described current production as `dpl_Ae1wtGV276g8MCFfV8kq2ainaHdr` serving `main` Build 0.3.0 / ClerkJS 5. This audit independently confirmed that state.

Discrepancies against the intended MVP release:

1. Production is the DevOps merge of `main`, not the MVP 0.3.4 candidate.
2. Production Clerk is Core 2, while the feature branch is Core 3.
3. `/admin` is absent on production.
4. Vercel automatically published `main` to production without a separate production-authorization step.

## Automatic deployment

Vercel project settings show:

- Git repository: `idlespoon/part-info-finder`
- Production branch: `main`
- Root directory: `partinfo-finder`
- Node.js: `24.x`

A merge or push to `main` creates a production deployment and updates `partinfo.work`. That happened after PR #14. Deployment settings were not changed.

## Guardrails observed

- No production deploy by this agent
- No rollback
- No production Neon access
- No Clerk secret values recorded
- No Supplier or MVP source changes

# Production Source Alignment — Build 0.3.3

**Date:** 2026-12-18  
**Branch:** `feature/mvp-0.3.1`  
**Remote:** `https://github.com/idlespoon/part-info-finder.git`  
**Production domain:** https://partinfo.work  
**Production deployment:** `dpl_HuEzpmGN3n9Pw4CNCoaMGCJJy3NM`  
**Production URL:** https://part-info-finder-vercel-j9b3hl5iy-my-part-info-6e4fa7f9.vercel.app

## Worktree

The dedicated worktree remained on `feature/mvp-0.3.1`. `main` was not merged. No force-push was used. Other worktrees were not modified.

## Uncommitted production fixes

Two live fixes were present only in the working tree at the start of 0.3.3:

1. Identification session persistence ordering in `partinfo-finder/lib/identify/pipeline.ts` — save the session before the usage row so the Neon foreign key succeeds.
2. Owner-cookie issuance in `partinfo-finder/middleware.ts` — mint one `partintel_sid`, forward it on the request, set it on the response, and keep `favicon.ico` inside the matcher.

Related 0.3.2 documentation and `.gitignore` updates were also uncommitted.

Secret scan of the repository passed before commit: no secret-like values were found.

## Commit

`1099580` — Align the feature branch with the deployed identification persistence and owner-cookie fixes.

That commit is local. It has not been pushed. Founder approval is required before push.

## Production versus feature branch

| Item | Production now | Feature branch |
|------|----------------|----------------|
| Live deployment | `dpl_HuEzpmGN3n9Pw4CNCoaMGCJJy3NM` | Not promoted |
| Persistence and cookie fixes | Deployed from the earlier working tree | Committed locally in `1099580` |
| Clerk SDK | Core 2 / ClerkJS `5.128.3` | Core 3 / `@clerk/nextjs` `7.15.3`, not yet committed at report time unless a later 0.3.3 commit is added |
| Buyer UX 0.3.3 | Not on production | Implemented locally and on preview |
| GitHub `feature/mvp-0.3.1` | Behind local commits and uncommitted 0.3.3 files | Push requires Founder approval |

Production still serves the pre-0.3.3 Clerk SDK. That is why the live outdated-Clerk message remains until an approved production promotion.

## Preview

Preview deployment `dpl_6SH6DBaNbUAVn2xSB2xTqXbMhDxn` was created from the local 0.3.3 working tree:

https://part-info-finder-vercel-pewz4phy7-my-part-info-6e4fa7f9.vercel.app

Preview is protected by Vercel Authentication. Production aliases were not changed.

## Remaining alignment work

1. Commit the 0.3.3 Clerk, UX, test, and documentation changes if the Founder wants them on the feature branch.
2. Push `feature/mvp-0.3.1` only after Founder approval.
3. Promote to production only after Founder approval.
4. After promotion, confirm production ClerkJS is 6.x and that live sign-in no longer shows the outdated-SDK message.

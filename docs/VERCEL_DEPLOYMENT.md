# Vercel Deployment — PartIntel Build 0.3.4

**Production domain:** https://partinfo.work  
**Also serving:** https://www.partinfo.work  
**Project:** `part-info-finder-vercel`  
**Team:** `my-part-info-6e4fa7f9`  
**Unrelated domain:** `mypartintel.com` was not modified

## Application root

The Next.js application lives in `partinfo-finder/`.

| Setting | Value |
|---------|--------|
| Framework | Next.js |
| Root Directory | `partinfo-finder` |
| Git repository | `idlespoon/part-info-finder` |
| Production branch | `main` |
| Node.js | `24.x` |
| Current production deployment | `dpl_Ae1wtGV276g8MCFfV8kq2ainaHdr` |
| Current production source | `main` after PR #14 |
| Last approved Core 3 production deployment | `dpl_DCNtn9Hn1FTbt2Hr9A8Bv9ct7tW6` |
| Ready 0.3.3 preview | `dpl_6SH6DBaNbUAVn2xSB2xTqXbMhDxn` |

Pushing `feature/mvp-0.3.1` creates or refreshes a Preview deployment. It does not change the production alias while the production branch remains `main`. A later merge or push to `main` can replace `partinfo.work`.

## Current status — 2026-12-18

| Check | Result |
|-------|--------|
| Vercel CLI | Logged in |
| Preview | Operational behind Vercel Authentication |
| Production | Serving `main` Build 0.3.0 / ClerkJS 5 |
| Deployment protection | `all_except_custom_domains` |
| Mistaken `rdm8` project | Left unused |
| 0.3.4 production promotion | Not performed; Founder approval required |

## Environment variables

Preview uses Clerk development keys and the `partintel-mvp` Neon resource.  
Production uses Clerk live keys and the `partintel-mvp-prod` Neon resource.

Both environments keep paid AI off. Secret values are not recorded here.

`PARTINTEL_ADMIN_USER_IDS` was not present in the inspected environment list.

## Rollback

Ready rollback candidates:

- `dpl_DCNtn9Hn1FTbt2Hr9A8Bv9ct7tW6` — last Core 3 production publish
- `dpl_Ae1wtGV276g8MCFfV8kq2ainaHdr` — current `main` production
- `dpl_HuEzpmGN3n9Pw4CNCoaMGCJJy3NM` — earlier 0.3.2 production

Do not promote or roll back without Founder approval.

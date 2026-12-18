# Vercel Deployment — PartIntel Build 0.3.2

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
| Production branch | `main` (not merged) |
| Node.js | `24.x` |
| Current production deployment | `dpl_HuEzpmGN3n9Pw4CNCoaMGCJJy3NM` |

The live production deployment was created from the dedicated worktree with the Vercel CLI so the session-order and owner-cookie fixes could ship without merging `main`.

## Current status — 2026-12-18

| Check | Result |
|-------|--------|
| Vercel CLI | Logged in as `frawmichael17-6752` |
| Root Directory | `partinfo-finder` |
| Preview | Operational, still behind Vercel Authentication |
| Production | Operational on `partinfo.work` and `www.partinfo.work` |
| Deployment protection | `all_except_custom_domains` |
| Mistaken `rdm8` project | Left unused |

## Environment variables

Preview uses Clerk development keys and the `partintel-mvp` Neon resource.  
Production uses Clerk live keys and the `partintel-mvp-prod` Neon resource.

Both environments keep:

```
PARTINTEL_AI_MODE=demo
PARTINTEL_PAID_AI_AUTHORIZED=false
PARTINTEL_RFQ_LIMIT_PER_HOUR=10
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
```

Paid AI keys were not added.

## Verified production paths

- `/`
- `/identify`
- `/search?q=6205`
- `/compare?partId=part-6205-2rs`
- `/rfq/new`
- `/sign-in`
- `/admin` unsigned gate
- `POST /api/identify` plus cookie-authenticated `GET`
- unsigned `POST /api/rfq` returns 401

# Production Readiness — PartIntel Build 0.3.4

**Date:** 2026-12-18  
**Branch:** `feature/mvp-0.3.1`  
**Live site:** https://partinfo.work  
**Also serving:** https://www.partinfo.work

## Decision

| Gate | Status |
|------|--------|
| Build 0.3.3 source on GitHub | Complete: `4e743f2` |
| Build 0.3.4 local stabilization | Implemented; push awaits Founder approval |
| Vercel preview | Ready 0.3.3 preview remains available |
| Neon preview and production databases | Connected; no new 0.3.4 migration |
| Clerk Core 3 | Present on the feature branch and 0.3.3 preview |
| `partinfo.work` production | Currently serving `main` / ClerkJS 5 |
| Founder approval for 0.3.4 push | Requested |
| Founder approval for production promotion | Not granted in this pass |
| Merge to `main` | Not performed |

## Git

The dedicated worktree remains on `feature/mvp-0.3.1`. `main` was not merged. No force-push was used.

## Authentication

The existing Clerk application was reused. Production keys are present. Live sign-in is currently on Core 2 because production follows `main`. Signed-in RFQ, sign-out, ownership, and admin scenarios still need real Clerk users after an approved Core 3 promotion.

## Database

No destructive migrations are required for 0.3.4. Identification sessions, RFQs, referrals, and user associations remain on the existing 0.3.2 schema.

## Security findings

Implemented:

- Secrets stay in Vercel environment variables
- Server-side ownership checks
- RFQ sign-in required when Clerk is configured
- Buyer-safe error messages with server-side diagnostics
- Paid AI remains off

Open items:

- Live production is not currently the Core 3 build
- `PARTINTEL_ADMIN_USER_IDS` is unset
- Rate limits are in-memory
- File bytes in Neon are stored as base64
- Signed-in ownership still needs a live user session
- `main` production deploys can overwrite a CLI alias

## Demonstration data

The catalog, interpreter, supplier names, prices, and availability notes remain labeled as demonstration or unknown. Photograph recognition is not operational.

# Production Authentication Validation — Build 0.3.4

**Date:** 2026-12-18  
**Application:** existing Clerk app `my-part-info`  
**Replacement Clerk application:** not created  
**Production test mode:** not enabled

## SDK and routes

| Item | Feature-branch / preview result |
|------|----------------------------------|
| `@clerk/nextjs` | `^7.15.3` |
| Preview ClerkJS | `clerk-js@6` |
| Preview SDK metadata | `7.15.3` |
| Sign-in route | `/sign-in` |
| Sign-up route | `/sign-up` |
| Session handling | server `auth()` with `isAuthenticated` |
| Sign-out control | Clerk `UserButton` when signed in |
| Unsigned RFQ | 401 with `Please sign in to submit your request.` |
| RFQ draft return path | `/sign-in?redirect_url=%2Frfq%2Fnew%3Fresume%3D1` |

## Environment inspection

Values were not printed.

| Surface | Result |
|---------|--------|
| Local Clerk keys | Present; development instance |
| Local `DATABASE_URL` | Not set; local demo store is used |
| Preview Clerk keys | Present |
| Preview database | Present |
| Production Clerk keys | Present |
| Production database | Present |
| Production sign-in URLs | Present |
| Paid AI flags | Present; paid AI remains unauthorized |
| `PARTINTEL_ADMIN_USER_IDS` | Not present in the inspected Vercel environment list |

Local Clerk uses development keys. Preview uses development keys. Production uses live keys. That split is correct.

## Live production at validation time

https://partinfo.work currently serves `main` deployment `dpl_Ae1wtGV276g8MCFfV8kq2ainaHdr`:

- `@clerk/nextjs` `6.39.12`
- `clerk-js@5`
- Identify form from the 0.3.0 application
- `/admin` returns 404

That live build is expected to hit Clerk’s minimum ClerkJS protection again. Core 3 is implemented on the feature branch and on the Ready 0.3.3 preview, and is not currently aliased to the custom domain.

## Protected surfaces

| Surface | Expected behavior |
|---------|-------------------|
| `POST /api/rfq` | Sign-in required when Clerk is configured |
| `GET /api/rfq/[id]` | Owner cookie or matching Clerk user |
| Identification session read | Owner cookie or matching Clerk user |
| Uploaded files | Owner cookie or matching Clerk user |
| `/admin` and `/api/admin/rfqs` | Administrator only |
| Supplier role | Cannot submit buyer RFQs or open administration |

## Scenarios still requiring legitimate Clerk sessions

These were not completed. No insecure shortcut was added.

### A. Buyer

- Sign in
- Create an identification session
- Prepare and submit an RFQ
- Retrieve the submitted RFQ
- Sign out

### B. Second buyer

- Confirm the first buyer’s RFQ cannot be read or changed

### C. Non-admin

- `/admin` denied
- `/api/admin/rfqs` rejected

### D. Administrator

- Authorized RFQ review
- Administrative operations remain restricted

Administrator IDs still need to be configured before this scenario can succeed.

### E. Supplier role

- Supplier restrictions remain enforced

## Remaining risk

Production sign-in stays on Core 2 until an approved Core 3 promotion. Signed-in ownership, sign-out, and admin access still need real Clerk users after that promotion. `main` Git deploys can replace a CLI production alias because the Vercel production branch is `main`.

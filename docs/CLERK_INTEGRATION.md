# Clerk Integration — PartIntel Build 0.3.2

## Purpose

Clerk provides sign-in, sign-out, and session handling for the customer-facing MVP. When Clerk is configured, RFQ submission requires a signed-in user.

The existing Clerk application `my-part-info` (`app_3NeLJOG8cgo5yAL6tFo2ZICOeI7`) was reused. A replacement application was not created.

## Current inspection — 2026-12-18

| Check | Result |
|-------|--------|
| Clerk CLI | Logged in as `frawmichael17@gmail.com` |
| Linked application | `my-part-info` |
| Development instance | Present; preview uses `pk_test_` / `sk_test_` keys |
| Production instance | `ins_3NesPHwH4SkO58BsHm7xCNwdFwt` on `partinfo.work` |
| Production keys | Live keys stored in Vercel Production only |
| DNS / SSL / mail | Complete |
| Sign-in UI | Email sign-in rendered on https://partinfo.work/sign-in |
| Social OAuth | Google, Vercel, and AgentID disabled in production because those providers had no production credentials |

## Application behavior

| Surface | Behavior |
|---------|----------|
| Header | Shows Clerk sign-in and user button when both Clerk keys are present |
| `/sign-in`, `/sign-up` | Render Clerk components |
| RFQ POST | Requires Clerk sign-in when Clerk is configured |
| RFQ GET | Allowed for the owner cookie or the matching Clerk user |
| Identification sessions | Stored with `ownerKey` and optional `clerkUserId` |
| Uploaded files | Private; access requires the owner cookie or matching Clerk user |
| `/admin` and `/api/admin/rfqs` | Blocked unless Clerk is configured and the user is an administrator |
| Supplier role | Cannot open administration or submit buyer RFQs |

Administrator access is granted by `PARTINTEL_ADMIN_USER_IDS` or `app_users.role = admin`. No administrator IDs were set in this pass.

## Verification still open

1. Complete a real email sign-in and sign-out
2. Submit an RFQ while signed in
3. Confirm RFQ ownership across two users
4. Confirm a non-admin cannot open `/admin`
5. Confirm a supplier account cannot submit a buyer RFQ
6. Add production Google / Vercel OAuth credentials later if those buttons should return

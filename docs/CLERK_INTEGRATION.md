# Clerk Integration — PartIntel Build 0.3.2

## Purpose

Clerk provides sign-in, sign-out, and session handling for the customer-facing MVP. Local demonstration still works without Clerk keys. When Clerk is configured, RFQ submission requires a signed-in user.

A replacement Clerk application was not created.

## Current inspection — 2026-12-18

| Check | Result |
|-------|--------|
| Clerk CLI | Not installed on this workstation |
| Clerk MCP | Authentication was requested; subsequent `whoami` and `list_applications` calls still required authentication |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Not set |
| `CLERK_SECRET_KEY` | Not set |
| Existing Clerk application identity | Not verified in this session |
| Live sign-in / sign-out | Not verified |

## Application behavior

| Surface | Behavior |
|---------|----------|
| Header | Shows Clerk sign-in and user button only when both Clerk keys are present |
| `/sign-in`, `/sign-up` | Render Clerk components when configured; otherwise show a local configuration notice |
| RFQ POST | Requires Clerk sign-in when Clerk is configured |
| RFQ GET | Allowed for the owner cookie or the matching Clerk user |
| Identification sessions | Stored with `ownerKey` and optional `clerkUserId` |
| Uploaded files | Private; access requires the owner cookie or matching Clerk user |
| `/admin` and `/api/admin/rfqs` | Blocked unless Clerk is configured and the user is an administrator |
| Supplier role | Cannot open administration or submit buyer RFQs |

Administrator access is granted by `PARTINTEL_ADMIN_USER_IDS` or `app_users.role = admin`.

Local demonstration does not expose an admin console.

## Preview credentials

Use Clerk development or preview keys for Vercel Preview. Do not place production secrets in Preview. Do not publish development authentication shortcuts.

Required variables:

```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
PARTINTEL_ADMIN_USER_IDS=
```

## Verification still required

After preview credentials exist:

1. Sign in
2. Sign out
3. Confirm session cookies
4. Confirm RFQ ownership across users
5. Confirm a non-admin cannot open `/admin`
6. Confirm a supplier account cannot submit a buyer RFQ

## Founder actions required

1. Confirm the existing Clerk application that should be used. Do not create a replacement without Founder approval.
2. Provide development/preview publishable and secret keys.
3. Provide the Clerk user IDs that should be administrators.

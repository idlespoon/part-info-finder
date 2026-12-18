# Clerk Authentication Repair — Build 0.3.3

**Date:** 2026-12-18  
**Application:** `my-part-info` (`app_3NeLJOG8cgo5yAL6tFo2ZICOeI7`)  
**Production instance:** `ins_3NesPHwH4SkO58BsHm7xCNwdFwt`  
**Development instance:** `ins_3NeLJLVu2FMxDmwHUlj7RinuLDY`  
**Replacement Clerk application:** not created

## Defect

The live sign-in page at https://partinfo.work/sign-in rendered the email form. After Continue, production displayed:

> This app uses an outdated version of Clerk, so signing in isn't available right now.

The same message appeared in the Founder's Firefox session and in this agent's browser check.

## Root cause

Production was running Clerk Core 2:

| Item | Value |
|------|--------|
| `@clerk/nextjs` | `6.39.12` |
| Transitive `@clerk/clerk-react` | `5.61.12` (deprecated) |
| Live `window.Clerk.version` | `5.128.3` |
| Next.js | `15.5.31` |
| Node.js | `24.x` |

Clerk's **Require a minimum ClerkJS version** protection is on by default for instances created on or after 12 November 2026. The default minimum is ClerkJS `6.42.3`. Core 2 SDKs load ClerkJS 5, so production sign-in is blocked.

Production Application Logs recorded `protect.sign_in.blocked` events with `clerk_js_version: 5.128.3` for `partinfo.work`.

The protection was not disabled or lowered. The supported repair is the Core 3 upgrade.

Official references:

- https://clerk.com/docs/guides/protect/protections/require-minimum-clerkjs-version
- https://clerk.com/docs/guides/development/upgrading/upgrade-guides/core-3

## Supported upgrade

`npx @clerk/upgrade --sdk=nextjs --release=core-3` upgraded the app to `@clerk/nextjs@7.15.3`.

Manual follow-up required by current Clerk Next.js guidance:

- `ClerkProvider` now sits inside `<body>`
- `SignedIn` / `SignedOut` replaced with `<Show>`
- Server `auth()` now checks `isAuthenticated`
- Sign-in and sign-up catch-all pages are wrapped in `<Suspense>`
- `middleware.ts` remains the Next.js 15 filename and still issues the owner cookie

No insecure authentication shortcut was enabled. Production test mode was not used. Credentials were not written into source or this report.

## Environment inspection

| Surface | Result |
|---------|--------|
| Production Clerk keys | Present in Vercel Production; values not printed |
| Preview Clerk keys | Present in Vercel Preview; development instance |
| Local `.env.local` | Clerk doctor reported development keys present |
| Clerk doctor | Passed for the linked existing application |
| Production domain | `partinfo.work` |

A full production instance-config dump was not written to disk.

## Verification

| Check | Result |
|-------|--------|
| Local ClerkJS after upgrade | `6.50.6` |
| Local unknown-email Continue | `Couldn't find your account.` Outdated-SDK message did not appear |
| Preview HTML | Loads `@clerk/clerk-js@6` and `@clerk/nextjs` `7.15.3` |
| Production ClerkJS | Still `5.128.3` until Founder-approved promotion |
| Email sign-in with a real user | Incomplete — no production or development user session was completed in this pass |
| Sign-out / session persistence | Incomplete pending a real signed-in session |
| Unsigned RFQ | Local and preview returned `401 Sign in to submit an RFQ.` |
| Unsigned admin API | Local and preview returned `403 Administrator access required.` |
| Unsigned admin page | Asks the visitor to sign in as an administrator |

## Remaining risk

Production sign-in stays blocked until this Core 3 build is promoted. Signed-in RFQ ownership, sign-out, and non-admin denial still need a real Clerk user session after preview or production promotion.

# Production Monitoring — Build 0.3.4

**Project:** `part-info-finder-vercel`  
**Domain:** https://partinfo.work  
**Log rule:** do not copy personal information, cookies, tokens, or secret values into reports.

## What to watch

| Area | Signal |
|------|--------|
| Vercel runtime | Function errors, 5xx responses, failed deployments |
| Clerk | `protect.sign_in.blocked`, outdated ClerkJS, sign-in failures |
| Database | Neon connection errors on identify, RFQ, referral, or file routes |
| RFQ | 401 unsigned, 403 supplier, 500 submit failures |
| Identification | 429 limits, 500 identification failures |

Server routes now log scoped diagnostics such as `[partintel:identify]` and `[partintel:rfq-submit]`. Those lines contain an error name and message only.

## Review performed in 0.3.4

| Check | Result |
|-------|--------|
| Current production logs, last 30 minutes | One Next.js server-action warning; no Clerk or database error records in that window |
| 0.3.3 production deployment logs | No runtime records returned for the inspected hour |
| Live production fingerprint | `main` deployment `dpl_Ae1wtGV276g8MCFfV8kq2ainaHdr`, ClerkJS 5 |

The empty 0.3.3 log window is consistent with that deployment no longer receiving custom-domain traffic after the `main` redeploy.

## Operator commands

```powershell
npx --yes vercel@69.4.0 inspect https://partinfo.work
npx --yes vercel@69.4.0 logs --deployment https://partinfo.work --since 30m
```

Confirm the HTML still loads `clerk-js@6` after any approved Core 3 promotion.

## Known monitoring gaps

- Rate limits are in-memory and are not coordinated across Vercel instances.
- Clerk dashboard logs remain the source of truth for `protect.sign_in.blocked`.
- Administrator activity cannot be monitored until an administrator identity is configured.
- Signed-in RFQ failures cannot be observed until a real buyer session exists.

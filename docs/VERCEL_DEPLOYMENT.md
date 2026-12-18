# Vercel Deployment — PartIntel Build 0.3.2

**Target production domain:** https://partinfo.work  
**Immediate objective:** a working Vercel preview  
**Public production:** requires separate Founder approval  
**Unrelated domain:** `mypartintel.com` must not be modified

## Application root

The Next.js application lives in `partinfo-finder/`. Any Vercel project for this MVP must use that directory as the Root Directory.

| Setting | Value |
|---------|--------|
| Framework | Next.js |
| Root Directory | `partinfo-finder` |
| Install Command | `npm ci` if a lockfile is present, otherwise `npm install` |
| Build Command | `npm run build` |
| Output | Next.js default |
| Node.js | `24.x` via `partinfo-finder/package.json` `engines.node` |

Vercel disabled Node.js 20 for new deployments on 2026-10-01. New PartIntel deployments must use 22.x, 24.x, or 26.x. This build pins `24.x`.

## Current inspection — 2026-12-18

| Check | Result |
|-------|--------|
| Vercel CLI | Logged out. `npx vercel whoami` reported no authenticated user. |
| `VERCEL_TOKEN` | Not set in the agent environment. |
| Local `.vercel` link | Absent |
| Existing Vercel project | Could not be listed without account login |
| GitHub repository | `idlespoon/part-info-finder` is public; `feature/mvp-0.3.1` is not on the remote yet |
| Preview deployment | Not created |
| Production deployment | Not created |
| `partinfo.work` assignment | Not changed |

A duplicate Vercel project was not created.

## Required preview environment variables

Set these on the Preview environment only. Do not copy production Neon credentials into Preview.

```
DATABASE_URL=<isolated Neon staging connection string>
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=<Clerk development/preview publishable key>
CLERK_SECRET_KEY=<Clerk development/preview secret>
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
PARTINTEL_ADMIN_USER_IDS=<comma-separated Clerk user IDs>
PARTINTEL_AI_MODE=demo
PARTINTEL_PAID_AI_AUTHORIZED=false
PARTINTEL_RFQ_LIMIT_PER_HOUR=10
```

Do not set paid AI keys unless the Founder explicitly authorizes them.

## Preview validation checklist

After a preview URL exists, verify:

- Homepage
- Identification interface
- Product search
- Product details
- Supplier comparison
- RFQ submission
- Authentication
- Database persistence
- Error handling
- Responsive layouts

## Domain notes

Read-only DNS inspection on 2026-12-18:

- `partinfo.work` nameservers: `ns1.vercel-dns.com`, `ns2.vercel-dns.com`
- Apex and `www` A records: `64.29.17.1`, `216.198.79.1`
- HTTPS handshake to `https://partinfo.work` failed from this workstation

The domain appears to be on Vercel DNS, but it was not assigned to a PartIntel preview. Do not attach `partinfo.work` until the Founder approves a verified production deployment.

## Founder actions required

1. Sign in to the Vercel CLI or provide a scoped `VERCEL_TOKEN`.
2. Confirm whether a PartIntel project already exists.
3. Approve GitHub push of `feature/mvp-0.3.1` if a Git-connected preview is required.
4. Provide Preview-only Neon and Clerk credentials.
5. Approve public production separately.

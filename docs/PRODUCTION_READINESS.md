# Production Readiness — PartIntel Build 0.3.2

**Date:** 2026-12-18  
**Branch:** `feature/mvp-0.3.1`  
**Target:** https://partinfo.work  
**Recommendation:** do not deploy publicly

Preview-readiness and production acceptance are separate. This report covers both, and it does not treat local unit tests as production proof.

## Decision

| Gate | Status |
|------|--------|
| Local 0.3.2 application work | Implemented |
| Automated tests, typecheck, lint, production build | Passed locally |
| Feature-branch commit | Prepared in this milestone |
| GitHub push | Waiting for Founder approval |
| Pull request | Waiting for push approval |
| Vercel preview | Blocked: Vercel CLI logged out, no token |
| Neon staging | Blocked: no `DATABASE_URL` or Neon API access |
| Clerk live verification | Blocked: no Clerk keys; Clerk account inspection not authenticated |
| `partinfo.work` production | Not approved; HTTPS currently fails |
| Founder public-deploy approval | Not granted |

## Git

The dedicated worktree remains on `feature/mvp-0.3.1`. `main` was not merged. No force-push was used.

Push and pull-request creation require Founder approval because the 0.3.1/0.3.2 work is not yet on GitHub.

## Tests

| Command | Result |
|---------|--------|
| `npm test` | 31 passed |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed on Node 24.12.0 |
| `npm audit --audit-level=high` | No high or critical findings; moderate findings remain in `drizzle-kit`/`eslint` tooling |

Local tests cover identification persistence, RFQ ownership helpers, referral persistence, private file access helpers, supplier applications, admin/supplier role helpers, RFQ rate limits, and missing preview-credential reporting. They ran against the local store because Neon was not configured.

The local buyer workflow also passed on `127.0.0.1:3001`: identification, catalog search, part details, supplier comparison, referral recording, RFQ submission, private file access, rejected invalid uploads, and a blocked admin console.

## Database

Neon staging is not connected. Persistence code is in place and falls back to local storage when `DATABASE_URL` is empty. Live Neon writes were not verified.

## Authentication

Clerk components and server-side checks are in place. Live sign-in, sign-out, and protected-route verification could not run without Clerk keys.

## Security findings

Implemented:

- Secrets stay in environment variables
- Server-side ownership checks for sessions, RFQs, and files
- Input validation on identification, RFQ, referral, upload, and supplier-application routes
- Identify and RFQ rate limits
- Upload type, size, and extension checks
- Private file responses with `Cache-Control: private, no-store`
- Admin routes blocked unless Clerk and an administrator identity are present
- Paid AI remains off unless both mode and Founder authorization are set

Open items:

- Preview credentials are missing
- Rate limits are in-memory and will not coordinate across Vercel instances
- File bytes in Neon are stored as base64; this is acceptable for an MVP preview and should move to private object storage before scale
- `https://partinfo.work` currently fails TLS handshake
- Vercel account and project mapping are unverified

No database credentials, Clerk secrets, Vercel tokens, or AI keys were found in the working tree.

## Demonstration data

The catalog, interpreter, supplier names, prices, and availability notes remain labeled as demonstration or unknown. Photograph recognition is not operational. The UI must not advertise live OCR.

## Known limitations

- Demonstration interpretation does not read photographs
- Catalog search still uses the labeled demo catalog
- Neon and Clerk are optional locally and required for a durable Vercel preview
- Node 24 is required for new Vercel deployments
- `mypartintel.com` was not modified
- Public production is not approved

## Estimated operating costs

These are planning estimates, not invoices.

| Service | Preview expectation |
|---------|---------------------|
| Vercel Hobby/Pro | Preview deployments can start on the existing plan; confirm the Founder account tier before production |
| Neon | An isolated staging branch is typically low-cost at MVP traffic; production compute depends on plan |
| Clerk | Development instances are usually free within Clerk's current limits; confirm before production |
| Paid AI | $0 while `PARTINTEL_PAID_AI_AUTHORIZED=false` |

Do not activate paid AI without Founder authorization.

## Founder approval requested

1. Approve GitHub push of `feature/mvp-0.3.1`
2. Sign in to Vercel or provide a scoped token
3. Confirm the existing Vercel project, or approve creating one if none exists
4. Provide Neon staging `DATABASE_URL`
5. Confirm the existing Clerk application and provide preview keys
6. After preview validation, separately approve or reject public deployment to `partinfo.work`

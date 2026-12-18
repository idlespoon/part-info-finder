# Production Readiness — PartIntel Build 0.3.2

**Date:** 2026-12-18  
**Branch:** `feature/mvp-0.3.1`  
**Live site:** https://partinfo.work  
**Also serving:** https://www.partinfo.work

## Decision

| Gate | Status |
|------|--------|
| Local 0.3.2 application work | Implemented |
| Automated tests, typecheck, lint, production build | Passed |
| Feature-branch commit | Earlier 0.3.2 commit is on GitHub; later persistence and cookie fixes are deployed and uncommitted |
| Pull request | https://github.com/idlespoon/part-info-finder/pull/15 |
| Vercel preview | Operational |
| Neon preview and production databases | Connected and migrated |
| Clerk | Existing `my-part-info` application; production email sign-in UI live |
| `partinfo.work` production | Serving the PartIntel MVP |
| Founder public-deploy approval | Granted by the request to put the MVP on `partinfo.work` |
| Merge to `main` | Not performed |

## Git

The dedicated worktree remains on `feature/mvp-0.3.1`. `main` was not merged. No force-push was used.

The production deployment currently includes uncommitted fixes in:

- `partinfo-finder/lib/identify/pipeline.ts`
- `partinfo-finder/middleware.ts`

Those files should be committed and pushed if the Git branch must match production.

## Tests

| Command | Result |
|---------|--------|
| `npm test` | 31 passed |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| Vercel production build | Passed |

## Live checks

- Homepage, identify, search, compare, RFQ form, and sign-in loaded on `partinfo.work`
- Identification persisted and could be read back with the owner cookie
- Unsigned RFQ returned 401
- Unsigned `/admin` asked for an administrator sign-in
- Demonstration catalog labeling remained visible
- Paid AI stayed off

## Database

Preview uses Neon resource `partintel-mvp`. Production uses `partintel-mvp-prod`. Schema `0000` and `0001` were applied to both.

## Authentication

The existing Clerk application was reused. Production DNS, SSL, and mail records are in place. Email sign-in is available. Social providers without production credentials were disabled so the sign-in card does not offer broken Google or Vercel buttons.

A full signed-in session was not completed in this pass, so signed-in RFQ ownership is still unverified.

## Security findings

Implemented:

- Secrets stay in Vercel environment variables
- Server-side ownership checks for sessions, RFQs, and files
- RFQ sign-in required when Clerk is configured
- Admin console blocked for unsigned visitors
- Paid AI remains off

Open items:

- Rate limits are in-memory and will not coordinate across Vercel instances
- File bytes in Neon are stored as base64
- No Clerk administrator user IDs were configured
- Signed-in RFQ ownership still needs a live user session

## Demonstration data

The catalog, interpreter, supplier names, prices, and availability notes remain labeled as demonstration or unknown. Photograph recognition is not operational.

## Known limitations

- Demonstration interpretation does not read photographs
- Catalog search still uses the labeled demo catalog
- `mypartintel.com` was not modified
- `main` was not merged
- Social login is off in production until OAuth credentials are added

## Estimated operating costs

| Service | Current expectation |
|---------|---------------------|
| Vercel Pro | Production and preview on the existing team plan |
| Neon Free | Two Marketplace databases, preview and production |
| Clerk | Existing application; production instance on `partinfo.work` |
| Paid AI | $0 while `PARTINTEL_PAID_AI_AUTHORIZED=false` |

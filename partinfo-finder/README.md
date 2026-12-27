# PartIntel web application — Build 0.3.4

Local Next.js application for multimodal industrial part identification and sourcing. Build 0.3.4 stabilizes authentication, ownership checks, buyer-safe errors, and release readiness on top of Build 0.3.3.

Public production promotion of this build requires Founder approval. Do not merge `main` from this worktree.

## Requirements

- Node.js 24.x for Vercel builds. This workstation keeps a portable Node 24 runtime in `.tools/`.
- Paid AI stays off unless `PARTINTEL_PAID_AI_AUTHORIZED=true`.
- Neon and Clerk are optional for local demonstration. Without them, PartIntel uses a labeled demo catalog and private local file storage.

## Commands

```powershell
$env:Path = "D:\Program Files (x86)\Grok\Projects\Big Business\partintel-mvp\.tools\node-v24.12.0-win-x64;" + $env:Path
cd partinfo-finder
npm install
npm test
npm run typecheck
npm run lint
npm run build
npm run dev
```

If port 3000 is free, open http://127.0.0.1:3000. On this workstation, a forwarded preview already uses 3000, so run `npx next dev -p 3001` and open http://127.0.0.1:3001.

On this Windows machine, a short junction `D:\pi-web` points at `partinfo-finder` so npm can extract packages reliably.

## Accounts, feedback, and material costs

- New sign-ups land on `/welcome` to fill in a profile and choose whether to share material costs. The box starts unticked and is optional.
- `/account` holds the profile, saved parts, history, material costs, and privacy controls. `/admin/feedback` is where administrators reply to and publish feedback.
- `drizzle/0002_accounts_feedback.sql` must be applied before this version is deployed. It only adds tables.
- When the consent wording in `lib/account/consent.ts` changes, change its version too.
- The limits on typical prices are in `lib/account/prices.ts`, with the reason for them.

## Safety

- Uploaded files stay private. Local demonstration uses `.data/`. A configured Neon preview stores file bytes server-side and still requires the owner cookie or matching Clerk user.
- When Clerk is configured, RFQ submission requires sign-in, and administration stays restricted.
- Demonstration interpretation does not invent part numbers or specifications.
- Partial part numbers are not treated as exact documented matches.
- AI hypotheses, catalog matches, technical compatibility, and supplier offers stay separately labeled.
- Demonstration catalog records follow contract `0.3.1` and are not live supplier data.
- Buyer-facing failures use plain language. Technical diagnostics stay in server logs.

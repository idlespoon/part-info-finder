# PartIntel web application — Build 0.3.0

Local Next.js application for multimodal industrial part identification and sourcing.

This build is **not approved for public deployment**.

## Requirements

- Node.js 18.18 or later. This workstation uses a portable Node 20 runtime in `.tools/`.
- Paid AI stays off unless `PARTINTEL_PAID_AI_AUTHORIZED=true`.
- Neon and Clerk are optional for local demonstration. Without them, PartIntel uses a labeled demo catalog and private local file storage.

## Commands

```powershell
$env:Path = "D:\Program Files (x86)\Grok\Projects\Big Business\.tools\node-v20.18.1-win-x64;" + $env:Path
cd partinfo-finder
npm install
npm test
npm run typecheck
npm run lint
npm run dev
```

Open http://127.0.0.1:3000

On this Windows machine, a short junction `D:\pi-web` points at `partinfo-finder` so npm can extract packages reliably.

## Safety

- Uploaded files are stored under `.data/` and are not public.
- Demonstration interpretation does not invent part numbers or specifications.
- Do not deploy until the founder reviews this build.

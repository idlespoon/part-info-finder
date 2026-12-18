# PartIntel

Public source repository for PartIntel / PartInfo Finder.

This repository is public. Do not commit secrets, `.env` files, n8n encryption keys, or production credentials.

## Layout

| Path | Purpose |
|------|---------|
| `partinfo-finder/` | Next.js marketplace application |
| `partintel-automation/` | Local n8n supplier-discovery automation |
| `partintel-qa/` | CI validation and QA failure classification |
| `docs/` | DevOps, CI, and autonomous-development docs |

## Local validation

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\run-local-ci.ps1
```

GitHub Actions run install, typecheck, lint, tests, build, and dependency audit. The first public `main` push passed those checks. They do not deploy to production and do not merge to `main`.

## Founder controls

- Production deploys require founder approval
- Merges to `main` require founder review
- Local n8n stays on `127.0.0.1`
- Paid APIs stay off unless explicitly authorized

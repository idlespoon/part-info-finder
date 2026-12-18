# CI/CD — PartIntel

## Current status

[idlespoon/part-info-finder](https://github.com/idlespoon/part-info-finder) is public. The first push to `main` was verified on GitHub Actions:

- [PartIntel CI](https://github.com/idlespoon/part-info-finder/actions/runs/50342582626) succeeded
- [PartIntel security](https://github.com/idlespoon/part-info-finder/actions/runs/50342582614) succeeded

## Local commands

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\run-local-ci.ps1
```

Equivalent package commands, from `partintel-qa/`:

| Check | Command |
|-------|---------|
| Install | `npm ci` |
| Typecheck | `npm run typecheck` |
| Lint | `npm run lint` |
| Unit tests | `npm test` |
| Build | `npm run build` |
| Workflow validation | `npm run ci:validate` |
| Secret scan | `npm run security:scan` |
| Dependency audit | `npm audit --audit-level=high` |
| Automation tests | `node ..\partintel-automation\tests\run-tests.js` |

The Next.js application lives in `partinfo-finder/`. The GitHub workflow runs install, typecheck, lint, test, build, and `npm audit --audit-level=high` when that package and its `app/` source are present. CI does not supply Neon, Clerk, or AI credentials; the app is expected to run its demo path without production secrets.

## Workflows

| File | Jobs |
|------|------|
| `.github/workflows/ci.yml` | QA foundation, automation tests, optional Next.js app |
| `.github/workflows/security.yml` | `npm audit`, secret scan, workflow least-privilege check |

Permissions are `contents: read`. Workflows do not reference Neon, Clerk, Vercel, or AI secrets. They do not deploy or merge.

## Isolated environments

- CI uses Node 20 on GitHub-hosted runners
- Tests use fixtures and local files only
- No production database credentials are required
- Automation tests run from `partintel-automation` without Neon or Clerk

## Deployment

There is no deployment job. `mypartintel.com` is currently a Squarespace coming-soon page. Vercel production deploys remain founder-controlled and are out of scope for autonomous agents.

## Remote verification

The founder confirmed this repository stays public. The first `main` push produced successful CI and security runs. Ruleset [Protect main](https://github.com/idlespoon/part-info-finder/rules/29922421) now requires those checks and a pull request before later `main` updates. Production deploy stays disabled. Merges stay founder-controlled. Details: [BUILD_0.2.1_REPORT.md](./BUILD_0.2.1_REPORT.md).

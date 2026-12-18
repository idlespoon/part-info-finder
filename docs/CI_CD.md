# CI/CD — PartIntel

## Current status

[idlespoon/part-info-finder](https://github.com/idlespoon/part-info-finder) is public. Default branch: `main`.

Verified remote results on 2026-12-18:

- First `main` push: [PartIntel CI](https://github.com/idlespoon/part-info-finder/actions/runs/50342582626) succeeded
- First `main` push: [PartIntel security](https://github.com/idlespoon/part-info-finder/actions/runs/50342582614) succeeded
- Open docs PR [#13](https://github.com/idlespoon/part-info-finder/pull/13) passed all five required checks

Dependabot opened 12 update pull requests. Four of those currently pass CI (`checkout` v7, `setup-node` v7, `js-yaml` 5.6.0, `@clerk/nextjs` 7.15.0). The others fail because of breaking major bumps or unpaired `react` / `react-dom` updates. Build 0.2.5 holds those incompatible majors and groups the React packages. See [DEPENDABOT_POLICY.md](./DEPENDABOT_POLICY.md). Failed updates are not merged.

Local testing on this workstation does not by itself prove a later GitHub Actions run.

## Local commands

Use Node 20. The system Node on this machine is `v17.3.1`, which cannot run the Next.js app (`engines.node >= 18.18.0`). A portable toolchain is available at:

`D:\Program Files (x86)\Grok\Projects\Big Business\.tools\node-v20.18.1-win-x64`

```powershell
$env:Path = "D:\Program Files (x86)\Grok\Projects\Big Business\.tools\node-v20.18.1-win-x64;" + $env:Path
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
| Diagnose a CI report | `npm run qa:diagnose -- --report reports\latest-ci.json` |
| Collect failed GitHub runs | `npm run qa:collect-ci` |
| Orchestrate monitor, queue, and daily summary | `npm run qa:orchestrate` |

The Next.js application lives in `partinfo-finder/`. GitHub Actions run install, typecheck, lint, test, build, and `npm audit --audit-level=high` when that package and its `app/` source are present. CI does not supply Neon, Clerk, or AI credentials; the app is expected to run its demo path without production secrets.

## Workflows

| File | Jobs |
|------|------|
| `.github/workflows/ci.yml` | QA foundation, automation tests, Next.js application |
| `.github/workflows/security.yml` | `npm audit`, secret scan, workflow least-privilege check |

Permissions are `contents: read`. Workflows do not reference Neon, Clerk, Vercel, or AI secrets. They do not deploy or merge.

Path filters are not used. Required status checks must report on every pull request to `main`. Skipping a required job by path would block merges.

## Isolated environments

- CI uses Node 20 on GitHub-hosted runners
- Tests use fixtures and local files only
- No production database credentials are required
- Automation tests run from `partintel-automation` without Neon or Clerk
- Failed-run collection uses the local `gh` CLI and writes gitignored reports

## Deployment

There is no deployment job. Production deploys remain founder-controlled.

## Remote verification

The founder confirmed this repository stays public. Ruleset [Protect main](https://github.com/idlespoon/part-info-finder/rules/29922421) requires a pull request and these checks: `QA foundation`, `Automation unit tests`, `Next.js application`, `Dependency security scanning`, `Secret and workflow controls`. Classic branch-protection settings are not used. Auto-merge is disabled. Production deploy stays disabled in CI. Merges stay founder-controlled. Details: [BUILD_0.2.1_REPORT.md](./BUILD_0.2.1_REPORT.md).

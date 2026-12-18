# Build 0.2.1 Report — Source control connection and required remote checks

**Date:** 2026-12-18  
**Repository:** https://github.com/idlespoon/part-info-finder  
**Visibility:** public, confirmed after the first push  
**Default branch:** `main`  
**First commit:** `3281a836b318c6effe4e9bb193683d4b32e4a681`

This report records verified remote results. Local-only claims from Build 0.2.0 are not reused as proof of GitHub Actions success.

## 1. Founder decision

The founder confirmed that `idlespoon/part-info-finder` remains public and authorized the source-control connection steps from Build 0.2.0.

## 2. First commit review

Git was initialized at the workspace root. The first commit contained 159 files covering:

- Next.js application source in `partinfo-finder/`
- Supplier Discovery automation in `partintel-automation/`
- QA foundation in `partintel-qa/`
- GitHub Actions workflows, Dependabot, and CODEOWNERS
- DevOps documentation

Excluded from the public commit:

- `partintel-automation/.env` and the live n8n encryption key
- `partintel-automation/local-files/` runtime exports, except `.gitkeep`
- `node_modules/`, `.tools/`, `.next/`, QA `dist/`, and local QA reports
- production Neon, Clerk, Vercel, GitHub, and AI credentials

Remote inspection after the push showed `partintel-automation/.env.example` and `local-files/.gitkeep` only. The live `.env` file was not present.

## 3. Remote GitHub Actions

Both workflows ran on the first push to `main` and completed successfully.

| Workflow | Run | Conclusion |
|----------|-----|------------|
| PartIntel CI | https://github.com/idlespoon/part-info-finder/actions/runs/50342582626 | success |
| PartIntel security | https://github.com/idlespoon/part-info-finder/actions/runs/50342582614 | success |

| Job | Conclusion |
|-----|------------|
| QA foundation | success |
| Automation unit tests | success |
| Next.js application | success |
| Dependency security scanning | success |
| Secret and workflow controls | success |

The Next.js job installed dependencies and passed typecheck, lint, unit tests, production build, and `npm audit --audit-level=high` without Neon, Clerk, or AI secrets.

GitHub annotated that `actions/checkout@v4` and `actions/setup-node@v4` target Node 20 and were forced onto Node 24. The jobs still passed. Workflow application runtime remains Node 20 via `setup-node`.

## 4. Local verification before the push

| Check | Result |
|-------|--------|
| QA typecheck, lint, build, workflow validation, secret scan | Passed |
| QA unit tests | `9 passed, 0 failed` |
| Automation tests | `45 passed, 0 failed` |
| Next.js typecheck | Passed |
| Next.js lint | Passed |
| Next.js unit tests | `17 passed, 0 failed` |
| Next.js production build | Passed locally after a clean `.next` directory |
| High-severity npm audit gates | Passed |

QA still reports moderate ESLint 8 findings. The Next.js app still reports moderate findings in ESLint and drizzle-kit's nested esbuild. Those did not fail the high-severity CI gate.

## 5. Security and founder controls

| Control | Status |
|---------|--------|
| Repository visibility | Public, as requested |
| Workflow permissions | `contents: read` |
| Production secrets in CI | Not used |
| Autonomous deploy | Not configured |
| Autonomous merge | Not configured |
| Local n8n | Remains localhost-only |
| Paid review tools | Not activated |

## 6. Branch protection

After the verified Actions runs, repository ruleset [Protect main](https://github.com/idlespoon/part-info-finder/rules/29922421) was enabled on `main`.

The ruleset:

- requires a pull request before changes land on `main`
- requires these status checks: `QA foundation`, `Automation unit tests`, `Next.js application`, `Dependency security scanning`, `Secret and workflow controls`
- blocks force-pushes and branch deletion
- lets the repository admin bypass, so the founder remains in control
- does not enable autonomous merge or production deploy

Classic branch-protection settings were not used. The ruleset is the active control. Required approving reviews are set to 0 so the sole founder can merge after CI without a second GitHub account. Production deploy remains disabled.

## 7. Limitations

- This workstation still uses a Windows path that can break Next.js cache writes; GitHub Ubuntu runners are the reliable Next.js build environment.
- Moderate dependency findings remain below the high-severity gate.
- GitHub Actions warned that Node 20 action runtimes are deprecated.
- The n8n QA orchestrator remains a design artifact and was not imported.
- Production deployment of the Next.js app is not approved.

## 8. Recommended next milestone

**Build 0.2.2 — Keep required checks current without widening autonomy**

1. Update GitHub Actions to current Node 24-compatible action versions
2. Keep required checks, no force-push, and founder-controlled merges
3. Leave production deploy disabled
4. Do not activate paid Bugbot, Autofix, or auto-merge

# Autonomous Development — PartIntel Build 0.2.0

## Operating rule

Autonomy may inspect, test, classify, and draft. The founder retains merge, deploy, secret, and production authority.

## Allowed without further approval

- Read the repository
- Run local tests, typecheck, lint, and builds
- Write local QA reports
- Draft issue text
- Recommend regression tests
- Propose workflow or documentation changes in a working tree

## Requires founder approval

- Creating or connecting a git remote
- Pushing to GitHub
- Merging to `main`
- Enabling Bugbot, Security Review, or other paid review products
- Importing or activating the n8n QA orchestrator
- Any Neon, Clerk, Vercel, or production change
- Live supplier research or paid APIs
- Making the public site a production application

## Code review recommendation

Prefer existing Cursor / Grok Build review tools over a custom review agent.

| Tool | Use | Paid? | Merge? |
|------|-----|-------|--------|
| Local agent review / `/review-bugbot` | Pre-push review of a git diff | Bugbot requires Premium or higher; Plus does not include it | No |
| Bugbot on pull requests | Inline PR comments | Usage-based; docs cite about $1.00–$1.50 per review | No |
| Bugbot Autofix | Optional Cloud Agent commits | Extra Cloud Agent usage | No; keep Autofix off or new-branch only |
| Security Review | PR security findings | Treat as paid / team-oriented; confirm plan before enabling | No |
| `/autopilot` | Keep a PR merge-ready | Cloud Agent usage | Documented to stop before merge |

Do not activate these products until the founder approves the plan and spend.

This workspace is not yet a git repository, so dedicated Bugbot / Agent Review flows that depend on a diff cannot run here yet.

## n8n orchestration design

Local n8n remains bound to `127.0.0.1:5679`. It is not public.

Designed workflow, **not imported**:

`partintel-qa/n8n/partintel-qa-orchestrator.workflow.json`

Intended behavior after founder approval:

1. Manual trigger only
2. Read `local-files/qa/latest-ci.json`
3. Count failures and unresolved items
4. Flag founder approvals
5. Write a local founder report

Forbidden in that workflow:

- Public webhooks or tunnels
- GitHub merge
- Vercel deploy
- Neon or Clerk credentials
- Paid AI nodes
- Changes to existing health-check or Supplier Discovery workflows

Existing n8n workflows remain:

- `PartIntel - Automation Health Check`
- `PartIntel - Supplier Discovery Agent`

MCP access is currently disabled on those workflows.

## Recommended next milestone

**Build 0.2.1 — Connect source control and required checks**

1. Confirm the public vs private visibility of `idlespoon/part-info-finder`
2. Initialize git locally without committing secrets
3. Push a founder-reviewed first commit
4. Verify GitHub Actions on that remote
5. Enable branch protection: required CI, no force-push, founder merge only
6. Keep production deploy disabled

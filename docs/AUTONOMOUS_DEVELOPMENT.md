# Autonomous Development — PartIntel

## Operating rule

Autonomy may inspect, test, classify, diagnose, and draft. The founder retains merge, deploy, secret, and production authority.

## Allowed without further approval

- Read the repository
- Run local tests, typecheck, lint, and builds
- Write local QA reports
- Collect failed GitHub Actions runs with read-only `gh` commands
- Draft issue text and development tasks
- Recommend regression tests
- Propose workflow or documentation changes in the DevOps working tree

## Requires founder approval

- Pushing to GitHub
- Opening pull requests
- Merging to `main`
- Changing the `Protect main` ruleset
- Repairing Git worktree registrations
- Enabling Bugbot, Security Review, or other paid review products
- Importing or activating the n8n development orchestrator
- Enabling n8n MCP access on workflows
- Any Neon, Clerk, Vercel, or production change
- Live supplier research or paid APIs
- Paid AI diagnosis
- Closing or merging Dependabot pull requests

## Code review recommendation

Prefer existing Cursor / Grok Build review tools over a custom review agent.

| Tool | Use | Paid? | Merge? |
|------|-----|-------|--------|
| Local agent review / `/review-bugbot` | Pre-push review of a git diff | Bugbot requires Premium or higher | No |
| Bugbot on pull requests | Inline PR comments | Usage-based | No |
| Bugbot Autofix | Optional Cloud Agent commits | Extra Cloud Agent usage | No |
| Security Review | PR security findings | Treat as paid / team-oriented | No |

Do not activate these products until the founder approves the plan and spend.

## n8n orchestration design

Local n8n remains bound to `127.0.0.1:5679`. It is not public. Docker container `partintel-n8n` was healthy during this handoff.

Designed workflow, **not imported**:

`partintel-qa/n8n/partintel-qa-orchestrator.workflow.json`

Intended behavior after founder approval:

1. Manual trigger only
2. Read local CI and diagnosis reports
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

n8n MCP currently reports that no workflows are available until instance MCP access is enabled. Leave that disabled unless the founder approves.

## Diagnosis path for Build 0.2.2

1. Detect failed CI locally or with `qa:collect-ci`
2. Retrieve redacted failure logs
3. Classify with deterministic rules
4. Draft structured defects, duplicates, and development tasks
5. Stop for founder approval before any code change or deploy

Paid AI is not used. Add it later only if deterministic diagnosis leaves a measured gap.

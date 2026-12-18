# DevOps Architecture — PartIntel

**Status:** Build 0.2.1 complete on `main`; Build 0.2.3 orchestrator implemented locally on `feature/devops-0.2.1`  
**Founder control:** Production changes, merges to `main`, and public deploys remain founder decisions  
**Remote:** [idlespoon/part-info-finder](https://github.com/idlespoon/part-info-finder)

## Purpose

This plane keeps continuous validation, failure diagnosis, and founder reporting reliable for three independent Cursor agents. It does not grant agents permission to merge, deploy, or modify production systems.

## Current system map

```
[Founder workstation DESKTOP-GMJEAB5]
  ├── Big Business/                         shared workspace, docs/build-0.2.1-report
  ├── Big Business/partintel-devops/        DevOps worktree, feature/devops-0.2.1
  ├── Big Business/partintel-mvp/           MVP worktree, feature/mvp-0.3.1
  ├── Big Business/partintel-suppliers/     Supplier worktree, feature/supplier-0.1.3
  ├── partinfo-finder/                      Next.js marketplace
  ├── partintel-automation/                 local n8n + Supplier Discovery
  ├── partintel-qa/                         TypeScript QA, CI validation, defect diagnosis
  └── .github/workflows/                    CI and security workflows

[Local n8n]  127.0.0.1:5679 only  (Docker: partintel-n8n)
[GitHub]     idlespoon/part-info-finder  public, main protected by ruleset
[Production] Neon, Clerk, Vercel — founder only
```

## Planes

| Plane | Responsibility | Write access |
|-------|----------------|--------------|
| Product application | Next.js identification and sourcing | MVP agent worktree |
| Local automation | n8n workflows, supplier staging files | Supplier agent worktree; local only |
| QA / DevOps | Typecheck, lint, test, build, scan, diagnose | DevOps worktree and local reports |
| GitHub | Source of truth and required checks | Founder merge only |
| Production | Neon, Clerk, Vercel, public catalog | Founder only |

## Validation flow

```
change
  → local CI (`scripts/run-local-ci.ps1` with Node 20)
  → GitHub Actions on pull request
  → deterministic diagnosis (`qa:diagnose` / `qa:collect-ci`)
  → founder reviews drafted tasks
  → founder merges / deploys
```

Agents may classify failures and draft issues. They may not modify production code from those drafts.

## What this architecture refuses

- Production database credentials in CI
- Autonomous merge into `main`
- Autonomous production deployment
- Public exposure of local n8n
- Paid review, AI diagnosis, or security products without founder approval

## Related documents

- [CI_CD.md](./CI_CD.md)
- [QA_AGENT.md](./QA_AGENT.md)
- [AUTONOMOUS_DEVELOPMENT.md](./AUTONOMOUS_DEVELOPMENT.md)
- [MULTI_AGENT_DEVELOPMENT.md](./MULTI_AGENT_DEVELOPMENT.md)
- [BUILD_0.2.1_REPORT.md](./BUILD_0.2.1_REPORT.md)
- [BUILD_0.2.2_PLAN.md](./BUILD_0.2.2_PLAN.md)

# Multi-agent development — PartIntel

Three Cursor agents share one GitHub repository and must not share a working tree.

## Worktrees

| Agent | Expected branch | Current path | Notes |
|-------|-----------------|--------------|-------|
| DevOps / QA | `feature/devops-0.2.1` | `D:\Program Files (x86)\Grok\Projects\Big Business\partintel-devops` | This agent owns CI, QA, security scanning, and DevOps docs |
| MVP website | `feature/mvp-0.3.1` | `D:\Program Files (x86)\Grok\Projects\Big Business\partintel-mvp` | Do not modify from the DevOps worktree |
| Supplier discovery | `feature/supplier-0.1.3` | `D:\Program Files (x86)\Grok\Projects\Big Business\partintel-suppliers` | Do not modify from the DevOps worktree |
| Shared workspace | `docs/build-0.2.1-report` | `D:\Program Files (x86)\Grok\Projects\Big Business` | Original workspace; leave other agents' uncommitted work untouched |

GitHub remote: `https://github.com/idlespoon/part-info-finder.git`

The three feature branches exist locally. They were not present on `origin` during this handoff.

## Ownership

| Area | Owner |
|------|-------|
| GitHub Actions, CI/CD, QA infrastructure, dependency scanning, DevOps docs | DevOps |
| Next.js app, AI identification, buyer experience, RFQ | MVP |
| Supplier discovery, n8n supplier workflows, catalog intelligence, review dashboard | Supplier |
| Merge, production, secrets, paid services | Founder |

## Isolation rules

- Do not switch another agent's branch
- Do not commit another agent's files
- Do not reset or clean another worktree
- Do not import or edit Supplier n8n workflows from DevOps
- Keep local-only data, `.env` files, and n8n keys out of Git

## Worktree registration risk

`git worktree list` still records the DevOps and Supplier worktrees at the pre-move paths:

- `D:/Program Files (x86)/Grok/Projects/partintel-devops` (`prunable`)
- `D:/Program Files (x86)/Grok/Projects/partintel-suppliers` (`prunable`)

The actual directories now live under `Big Business\`. Git commands inside the current DevOps folder still resolve to `feature/devops-0.2.1`. Repairing the registration requires founder approval because it mutates shared Git metadata.

Do not run `git worktree prune` or `git worktree repair` without that approval.

## Integration path

1. Each agent works only in its worktree
2. DevOps validates CI definitions and QA tooling
3. Founder reviews pull requests into `main`
4. Required checks must pass unless the founder uses admin bypass
5. Production deploy stays outside autonomous agent control

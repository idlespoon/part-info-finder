# Founder local operations

These steps change credentials, shared runtime, merge state, deployment settings, or production aliases. Build 0.2.6 documented them and did not execute credential replacement, n8n remount, merge, deploy, rollback, or Vercel setting changes. After the audit, the Founder authorized the DevOps branch pushes, closing PR #13, MVP-agent resolution of PR #15, and keeping automatic production deploys.

## Current n8n

Local n8n is healthy at `http://127.0.0.1:5679`.

The shared container `partintel-n8n` is still mounted from the Supplier worktree:

- `/files` → `D:\Program Files (x86)\Grok\Projects\Big Business\partintel-suppliers\partintel-automation\local-files`
- `/workflows` → Supplier workflows, read-only
- `/home/node/.n8n` → volume `partintel_n8n_data`

`/files/qa` is not present. The Development Orchestrator reads `/home/node/.n8n-files/qa`.

Do not recreate the container, delete volumes, change mounts, or restart shared services while Supplier workflows use this environment.

## QA reporting workflow

The imported workflow `PartIntel - Development Orchestrator` (`1jmsfPPHb2fLezEw`) remains inactive. Last recorded successful manual execution: `2026-12-18T19:28:00.250Z`.

Remaining activation requirements, all founder-controlled:

- Keep the workflow inactive until activation is approved
- Copy fresh DevOps reports into `/home/node/.n8n-files/qa` if a later n8n run is required; do not remount for that copy
- Enable n8n MCP access for the workflow only if the Founder wants MCP execution
- Do not activate schedules, public webhooks, or paid AI

## Remount n8n to the DevOps worktree

Run this only after founder approval and only when Supplier work can pause:

```powershell
cd "D:\Program Files (x86)\Grok\Projects\Big Business\partintel-devops\partintel-automation"
docker compose down
docker compose up -d
```

This recreates the shared container. It was not run.

## Least-privilege GitHub token

Create a fine-grained personal access token for `idlespoon/part-info-finder` with:

- Contents: Read
- Metadata: Read
- Actions: Read
- Pull requests: Read
- Commit statuses: Read

Do not grant administration, write, or merge permissions. Sign in with that token only after it can list Actions runs and pull requests.

```powershell
gh auth login
```

Do not paste the token into chat, reports, or source files. Do not revoke the current login until the replacement is tested.

## Production and release

Vercel currently deploys `main` to production automatically. The Founder chose to keep that behavior. Do not merge to `main`, promote, roll back, or change that setting without Founder approval. See [RELEASE_GOVERNANCE.md](./RELEASE_GOVERNANCE.md).

## Still founder-controlled

- Merge to `main`
- Production deploy, promote, or rollback
- Vercel production-branch or auto-deploy settings
- Closing remaining dependency pull requests
- Conflict resolution on another agent's branch, except the authorized MVP-agent resolution of PR #15
- Further pushes after the authorized 0.2.5 and 0.2.6 updates
- Paid AI or Cursor Cloud Agent spend
- Autonomous code changes
- n8n schedules or public webhooks
- Shared container restart or remount

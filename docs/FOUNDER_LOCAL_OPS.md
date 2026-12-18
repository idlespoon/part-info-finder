# Founder local operations

These steps change credentials, shared runtime, merge state, or deployment. Build 0.2.5 documented them and did not execute credential replacement, n8n remount, merge, or deploy.

## Current n8n

Local n8n is healthy at `http://127.0.0.1:5679`.

The shared container `partintel-n8n` is still mounted from the Supplier worktree:

- `/files` → `D:\Program Files (x86)\Grok\Projects\Big Business\partintel-suppliers\partintel-automation\local-files`
- `/workflows` → Supplier workflows, read-only
- `/home/node/.n8n` → volume `partintel_n8n_data`

`/files/qa` is not present. The Development Orchestrator reads `/home/node/.n8n-files/qa`.

Do not recreate the container, delete volumes, change mounts, or restart shared services while Supplier workflows use this environment.

## Manual orchestrator run used in this build

Reports were copied into the existing container path `/home/node/.n8n-files/qa`. The inactive workflow `PartIntel - Development Orchestrator` (`1jmsfPPHb2fLezEw`) was executed with the n8n CLI on unused broker ports. Supplier workflows were not changed.

## Remount n8n to the DevOps worktree

Run this only after founder approval and only when Supplier work can pause:

```powershell
cd "D:\Program Files (x86)\Grok\Projects\Big Business\partintel-devops\partintel-automation"
docker compose down
docker compose up -d
```

This recreates the shared container. It was not run.

## Least-privilege GitHub token

Create a fine-grained personal access token for `idlespoon/part-info-finder` with `actions:read`, `contents:read`, and `metadata:read`. Sign in with that token only after it can list Actions runs.

```powershell
gh auth login
```

Do not paste the token into chat, reports, or source files. Do not revoke the current login until the replacement is tested.

## Still founder-controlled

- Merge to `main`
- Production deploy or Vercel promote
- Closing remaining dependency pull requests
- Paid AI or Cursor Cloud Agent spend
- Autonomous code changes
- n8n schedules or public webhooks
- Shared container restart or remount

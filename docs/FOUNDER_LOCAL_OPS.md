# Founder local operations — n8n mount and GitHub token

These steps change local runtime or credentials. They were documented in Build 0.2.5 and were not executed automatically.

## Current local n8n mount

The running `partintel-n8n` container was started from the Supplier compose project. `/files` currently maps to:

`D:\Program Files (x86)\Grok\Projects\Big Business\partintel-suppliers\partintel-automation\local-files`

DevOps reports are written in this worktree under `partintel-automation/local-files/qa`. The Development Orchestrator can also read `/home/node/.n8n-files/qa`.

Do not restart n8n while Supplier workflows are in use.

## Remount n8n to the DevOps worktree

Run this only when Supplier work can pause. It recreates the shared local n8n container from the DevOps compose file so `/files` maps to this worktree.

```powershell
cd "D:\Program Files (x86)\Grok\Projects\Big Business\partintel-devops\partintel-automation"
docker compose down
docker compose up -d
```

Then confirm:

```powershell
docker inspect partintel-n8n --format "{{json .Mounts}}"
```

The `/files` source should be the DevOps `local-files` directory. Keep the bind on `127.0.0.1:5679`. Do not enable public webhooks or schedules.

## Least-privilege GitHub token

The current `gh` login uses `repo`, `read:org`, and `gist`. Monitoring only needs:

- `actions:read`
- `contents:read`
- `metadata:read`

Create a fine-grained personal access token for `idlespoon/part-info-finder` with those read permissions. Then sign in with that token:

```powershell
gh auth login
```

Do not paste the token into chat, reports, or source files. Do not revoke the current login until the new read-only login can list Actions runs.

## Still founder-controlled

- Merge to `main`
- Production deploy
- Paid AI or Cursor Cloud Agent spend
- Autonomous code changes
- n8n schedules or public webhooks

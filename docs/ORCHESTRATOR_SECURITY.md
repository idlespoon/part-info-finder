# Orchestrator security — Build 0.2.6

The development orchestrator monitors GitHub Actions, classifies failures, and drafts founder reports. It does not modify code, open pull requests, merge, or deploy.

## Credential handling

| Rule | Implementation |
|------|----------------|
| No credentials in Git | Tokens stay in the local `gh` keyring or process environment |
| Least privilege | Recommended permissions: `actions:read`, `contents:read`, `metadata:read`, `pull-requests:read`, `statuses:read` |
| No production secrets | Neon, Clerk, Vercel, and AI keys are not used |
| Redaction | Failure logs and API errors pass through secret redaction |
| Local reports only | Monitor, queue, cost, and summary files are gitignored |

The current workstation `gh` login has broader `repo` scope. Prefer a fine-grained read-only token before any shared or scheduled use. Token replacement steps are in [FOUNDER_LOCAL_OPS.md](./FOUNDER_LOCAL_OPS.md). The current login was not revoked.

## n8n controls

- n8n remains bound to `127.0.0.1:5679`
- The orchestrator workflow is importable and inactive
- The workflow has a manual trigger only
- No public webhook is defined
- n8n reads local files under `/files/qa` or `/home/node/.n8n-files/qa`; it does not store GitHub credentials
- The live container may still be mounted to the Supplier `local-files` directory until a founder remount; see [FOUNDER_LOCAL_OPS.md](./FOUNDER_LOCAL_OPS.md)
- Importing or activating the workflow requires founder approval
- Supplier Discovery workflows are not modified

## Human approval gates

The local approval queue always creates pending items for:

- corrective code changes
- pull request creation
- merge to `main`
- production deployment
- n8n import
- paid AI
- Cursor Cloud Agent execution

`qa:approve` refuses to record a decision unless `--founder-approval` is present. Queue items are never auto-approved.

## What remains forbidden

- Public n8n exposure
- Autonomous code modification
- Autonomous merge or deploy
- Production Neon access
- Paid AI or Cursor Cloud Agent calls
- Writing secrets into reports or workflow JSON

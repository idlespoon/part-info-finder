# GitHub integration — Build 0.2.5

Monitoring uses the local `gh` CLI against `idlespoon/part-info-finder`. No GitHub token is stored in the repository.

## Current access

The workstation login is `idlespoon` with scopes `gist`, `read:org`, and `repo`. That is broader than monitoring needs.

Recommended least-privilege scopes:

- `actions:read`
- `contents:read`
- `metadata:read`

Do not grant repository administration privileges to automated agents. Do not revoke the current login until a replacement read-only login can list Actions runs and pull requests.

## What monitoring reads

- Latest workflow runs
- Failed job logs
- Open pull requests and required checks
- Pull request #14 merge state
- `main` commit status for Vercel
- GitHub deployments API

GitHub API failures are returned without credential material. Paid AI is not used.

## Pull request readiness

A pull request is merge-ready only when it is open, not draft, GitHub reports `MERGEABLE`, and these required checks succeeded:

- QA foundation
- Automation unit tests
- Next.js application
- Dependency security scanning
- Secret and workflow controls

`CONFLICTING` or unknown mergeability is blocked. Merge-ready still requires founder approval.

## Production deployment risk

Vercel Git integration is active. Pull requests receive Vercel preview statuses. After PR #14 was merged to `main`, the merge commit reported Vercel status `success`. The GitHub deployments API still returned no records, and the Vercel dashboard page did not expose environment details without login. Production versus preview for that `main` deployment is therefore unconfirmed.

This agent did not merge PR #14 and did not deploy.

## Future Cursor coding-agent contract

Design only. Not activated.

1. Detect a validated defect from a grouped root cause
2. Create a development task owned by the correct workstream
3. Assign an isolated coding agent on a new branch
4. Generate a proposed correction
5. Run automated tests
6. Open a draft pull request
7. Request founder approval

Until the founder authorizes this path, `cursorCloudAgentsEnabled` stays `false`, no coding agent is launched, and no draft pull request is opened by automation.

See [CURSOR_CLOUD_AGENT_INTEGRATION.md](./CURSOR_CLOUD_AGENT_INTEGRATION.md).

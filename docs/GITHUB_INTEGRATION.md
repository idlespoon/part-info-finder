# GitHub integration — Build 0.2.6

Monitoring uses the local `gh` CLI against `idlespoon/part-info-finder`. No GitHub token is stored in the repository.

## Current access

The workstation login is `idlespoon` with classic scopes `gist`, `read:org`, and `repo`. That is broader than monitoring needs and includes write capability.

Recommended least-privilege fine-grained permissions for `idlespoon/part-info-finder`:

- Contents: Read
- Metadata: Read
- Actions: Read
- Pull requests: Read
- Commit statuses: Read

Do not grant:

- Administration
- Contents write
- Pull requests write
- Workflows write
- Automatic merge permissions

Do not revoke the current login until a replacement read-only login can list Actions runs, pull requests, and commit statuses. Do not paste token values into chat, reports, or source files.

The QA package records the recommended permission names as `actions:read`, `contents:read`, `metadata:read`, `pull-requests:read`, and `statuses:read`.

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

Current blocked examples: #13 and #15 are conflicting; #17, #20, and #22 fail required checks.

## Production deployment risk

Vercel Git integration is active and production branch is `main`. After PR #14 was merged, Vercel created production deployment `dpl_Ae1wtGV276g8MCFfV8kq2ainaHdr` from `c1e1719` and aliased `partinfo.work` to it. See [PRODUCTION_DEPLOYMENT_AUDIT.md](./PRODUCTION_DEPLOYMENT_AUDIT.md) and [RELEASE_GOVERNANCE.md](./RELEASE_GOVERNANCE.md).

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

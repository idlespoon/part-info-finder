# Agent Security — Build 0.1.3

This document extends [SECURITY.md](./SECURITY.md) for the Supplier Discovery Agent.

## Controls in this milestone

| Control | Implementation |
|---------|----------------|
| Localhost-only n8n | `127.0.0.1:5679` |
| No production database | No Neon credentials, no production writes |
| No supplier outreach | Workflow has no email, SMS, or webhook send nodes |
| No paid AI | `allowPaidAi` is rejected; max AI requests = 0 |
| Demonstration labeling | Synthetic records carry `isDemo` and `SYNTHETIC_DEMONSTRATION` |
| Human verification gate | Automated runs cannot set `VERIFIED` or `REJECTED` |
| Local file boundary | File nodes restricted to `/files` and `/home/node/.n8n-files` |
| Least-privilege Code modules | Only `crypto`, `fs`, and `path` are allowlisted |
| Secrets stay local | `.env` remains gitignored; credentials are not stored in workflow JSON |

## Research rules

Authorized sources for a future live mode:

- public business directories
- official supplier websites
- manufacturer websites
- authorized search APIs
- supplier-provided catalogs
- publicly available business information

Not allowed:

- bypassing access restrictions
- unauthorized scraping
- assuming partnerships exist
- fabricating supplier facts
- presenting demonstration fixtures as real research

If no authorized provider is configured, the agent stays in demonstration mode.

Build 0.1.2 live adapters exist, but external requests stay disabled until founder approval and licensing review. Automated agents cannot impersonate human reviewers. The review dashboard binds to localhost only.

Dashboard 2.0 uses a local passphrase, HttpOnly session cookies, and CSRF tokens on state-changing routes. Reviewer identity comes from the session. Catalog Intelligence stores products separately from supplier candidates and blocks `UNKNOWN_RIGHTS` commercial export.

## AI rules

AI is prepared for later classification and summarization, but it is not activated.

AI must not:

- fabricate companies or addresses
- invent pricing or inventory
- claim unverified relationships
- certify technical compatibility
- publish unverified information

Paid AI APIs require founder approval before any credential is added.

## Filesystem

Build 0.1.1 sets:

```text
NODE_FUNCTION_ALLOW_BUILTIN=crypto,fs,path,zlib
N8N_RESTRICT_FILE_ACCESS_TO=/files;/home/node/.n8n-files
```

`zlib` is allowlisted so Catalog Intelligence can read XLSX archives and FlateDecode PDF streams. `child_process` remains blocked.

`child_process` is not allowlisted. The existing `./local-files:/files` mount is the staging area.

## Network posture

- Do not publish n8n on `0.0.0.0`
- Do not add a public tunnel
- Do not activate recurring schedules
- Do not enable production webhooks

## Human actions that still require the founder

- Signing in to the n8n UI
- Enabling MCP access on a workflow, if desired
- Approving any live research provider
- Approving any paid API
- Marking a real supplier `VERIFIED`
- Any production database change

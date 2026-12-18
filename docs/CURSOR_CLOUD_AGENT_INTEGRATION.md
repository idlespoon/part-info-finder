# Future Cursor coding-agent integration

**Status:** Design only. Not activated.  
**Cost authorization:** $0.00  
**Founder approval required:** yes

## Intended later workflow

1. Detect a validated defect from GitHub monitoring and root-cause grouping
2. Create a development task for the owning workstream
3. Assign an isolated Cursor coding agent on a new branch
4. Generate a proposed correction
5. Run automated tests
6. Open a draft pull request
7. Request founder approval

Cursor Cloud Agents may also be asked for a second opinion on `UNKNOWN` failures after deterministic diagnosis, and only after the founder approves spend.

## Guardrails

- Do not launch Cloud Agents from the current orchestrator
- Do not grant Cloud Agents merge, deploy, administration, or production secret access
- Keep n8n off the public internet
- Record every future Cloud Agent call in the cost ledger
- Stop when the daily spend cap is reached
- Prefer local deterministic diagnosis for known failure classes such as `DEPENDENCY` and `TYPE_ERROR`
- Keep draft pull requests unmerged until founder review

## Required founder decisions

1. Whether Cloud Agent spend is authorized
2. Daily and per-run cost caps
3. Whether agents may open draft pull requests
4. Whether agents may comment on existing pull requests

Until those decisions are recorded, `cursorCloudAgentsEnabled` stays `false`.

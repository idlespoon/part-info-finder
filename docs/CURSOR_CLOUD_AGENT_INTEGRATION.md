# Future Cursor Cloud Agent API integration

**Status:** Design only. Not activated.  
**Cost authorization:** $0.00  
**Founder approval required:** yes

## Intended later use

Cursor Cloud Agents may eventually help with unclear CI failures after deterministic diagnosis. They must not become the default path.

Proposed sequence:

1. Local orchestrator detects a failed run
2. Deterministic rules classify the failure
3. Duplicate fingerprints are removed
4. If the class is `UNKNOWN` and the founder has approved spend, a Cloud Agent may be asked for a second opinion
5. The Cloud Agent may draft a patch on a new branch
6. The founder reviews the draft, pull request, merge, and deploy

## Guardrails

- Do not launch Cloud Agents from the current orchestrator
- Do not grant Cloud Agents merge, deploy, or production secret access
- Keep n8n off the public internet
- Record every future Cloud Agent call in the cost ledger
- Stop when the daily spend cap is reached
- Prefer local deterministic diagnosis for known failure classes such as `DEPENDENCY` and `TYPE_ERROR`

## Required founder decisions

1. Whether Cloud Agent spend is authorized
2. Daily and per-run cost caps
3. Whether agents may open pull requests
4. Whether agents may comment on existing pull requests

Until those decisions are recorded, `cursorCloudAgentsEnabled` stays `false`.

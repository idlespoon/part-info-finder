# Orchestrator cost controls — Build 0.2.3

Default spending authorization: **$0.00**

An available API key is not authorization to incur charges.

## Hard limits

| Limit | Value |
|-------|-------|
| Paid AI | Disabled |
| Cursor Cloud Agents | Disabled |
| Maximum estimated cost per run | $0.00 |
| Workflow runs per poll | 20 |
| Failed-run logs per poll | 10 |
| Log characters retained | 20,000 |
| GitHub API calls per run | 40 |
| Retries | 3, bounded backoff |
| n8n public exposure | None |

Retryable errors are limited to rate limits, timeouts, and transient HTTP 502/503/504 responses. Non-retryable failures stop immediately.

## What is recorded

Each orchestrator run writes `partintel-qa/reports/cost-ledger.json` with:

- GitHub API call count
- estimated cost `$0.00`
- actual cost `$0.00`
- paid AI disabled
- Cursor Cloud Agents disabled

GitHub monitoring uses read-only API calls from the founder workstation. It does not start extra GitHub-hosted jobs.

## Founder approval required before spend

- Paid model APIs
- Cursor Cloud Agent executions
- Bugbot or other paid review products
- Any increase of `maxEstimatedCostUsd` above `0`

Until that approval, unknown future Cloud Agent prices stay unestimated and unused.

# Autonomous QA operations — Build 0.2.6

The QA orchestrator monitors GitHub Actions, groups failures, tracks issue lifecycle, and writes a founder report. It does not modify application code, merge, or deploy.

## Commands

From `partintel-qa/`:

```powershell
npm run qa:orchestrate
npm run qa:ops-report
npm run qa:queue
npm run qa:daily-summary
```

Reports are written under `partintel-qa/reports/` and are gitignored.

## Monitoring loop

1. Inspect the latest 20 GitHub Actions runs
2. Fetch failed logs within the configured bounds
3. Classify each defect
4. Group defects by root cause
5. Queue one founder review per root cause
6. Update issue lifecycle: new, open, resolved
7. Write cost and usage data
8. Generate the founder operations report

Paid AI and Cursor Cloud Agents stay disabled. Estimated operating cost remains `$0.00`.

## Duplicate control

- Repeated compiler errors collapse into one root cause
- QA foundation and secret-scan jobs that fail on the same file share one root cause
- A pending review is not opened twice for the same root cause
- If grouping changes, stale pending reviews for the same file and defect class are superseded
- A resolved root cause does not reopen without new evidence

## Severity

| Class | Typical severity |
|-------|------------------|
| `SECRET_EXPOSURE` | critical |
| `DEPENDENCY`, `TYPE_ERROR`, `SECURITY`, `BUILD` | high |
| `LINT`, `ENVIRONMENT` | medium |

The MVP secret-scan failures still in earlier polls were caused by a Clerk-shaped test fixture, `sk_test_example`, in `partinfo-finder/tests/build-0.3.2.test.ts`. The scanner now reports the matched pattern instead of the first source line. Application tests were not modified.

## Founder report

`qa:ops-report` writes `founder-ops-report.json` with:

- system health
- development status
- automation status
- founder decisions

Missing n8n history is left `null`. The report does not invent execution counts.

## Guardrails

- No autonomous code changes
- No automatic merge
- No production deploy by this agent
- No paid AI
- No public n8n webhook
- No Supplier workflow changes
- No Vercel production-setting changes
- No rewrite of another agent's conflicting branch

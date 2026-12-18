# QA Agent — PartIntel

The QA agent is a local, deterministic classifier, diagnostician, and development orchestrator. It reads test and CI failures, drafts issues, queues founder approvals, and writes daily summaries. It does not modify production code.

Build 0.2.6 keeps that boundary. Release stages and the confirmed Vercel production auto-deploy risk are documented in [RELEASE_GOVERNANCE.md](./RELEASE_GOVERNANCE.md).

Paid model APIs are not required and are not activated.

## Capabilities

| Capability | Implementation |
|------------|----------------|
| Read test failures | Parses `FAIL` lines, TypeScript errors, ESLint output, CI JSON reports, and GitHub Actions logs |
| Detect failed GitHub runs | Read-only `qa:collect-ci` using the local `gh` CLI |
| Classify defects | `UNIT_TEST`, `TYPE_ERROR`, `LINT`, `BUILD`, `DEPENDENCY`, `SECURITY`, `SECRET_EXPOSURE`, `CONFIGURATION`, `ENVIRONMENT`, `UNKNOWN` |
| Identify likely root causes | Rule-based explanations from the failing check and redacted evidence |
| Prepare development issues | Markdown drafts with severity, fingerprint, evidence, and guardrails |
| Detect duplicate issues | SHA-256 fingerprint of check, name, file, and normalized message |
| Prepare development tasks | Workstream owner plus founder-approval requirement |
| Recommend regression tests | Per-class recommendations; failing tests stay named regressions |

## Commands

```powershell
cd partintel-qa
npm run qa:analyze -- --report reports\latest-ci.json --out reports\latest-qa.json
npm run qa:diagnose -- --github-run tests\fixtures\sample-github-run.json --log tests\fixtures\sample-github-failed.txt
npm run qa:collect-ci
npm run qa:orchestrate
npm run qa:queue
npm run qa:daily-summary
npm run qa:ops-report
```

Known open issues can be supplied as JSON:

```json
[{ "fingerprint": "1190e3a68e2ba237", "title": "[UNIT_TEST] example", "status": "open" }]
```

## Output contract

Every analysis or diagnosis result includes:

- `productionCodeModified: false`
- `autoFixAllowed: false`
- `aiUsed: false` on diagnosis reports
- redacted evidence
- founder-approval flags before code modification

## Guardrails

- No production writes
- No autonomous merge
- No autonomous deploy
- Secrets in logs are redacted before issue drafts are written
- Fixture tests cover classification, duplicate detection, secret redaction, and GitHub-run diagnosis
- Collection does not open GitHub issues

## What this agent does not do

- Open GitHub issues automatically
- Push commits
- Call paid AI providers
- Change Supplier Discovery or MVP source files
- Treat a drafted issue as an approved fix

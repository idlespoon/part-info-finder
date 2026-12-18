# QA Agent — PartIntel Build 0.2.0

The QA agent is a local, deterministic classifier. It reads test and CI failures, drafts issues, and recommends regression tests. It does not modify production code.

Paid model APIs are not required and are not activated.

## Capabilities

| Capability | Implementation |
|------------|----------------|
| Read test failures | Parses `FAIL` lines, TypeScript errors, ESLint output, and CI JSON reports |
| Classify defects | `UNIT_TEST`, `TYPE_ERROR`, `LINT`, `BUILD`, `DEPENDENCY`, `SECURITY`, `SECRET_EXPOSURE`, `CONFIGURATION`, `ENVIRONMENT`, `UNKNOWN` |
| Identify likely root causes | Rule-based explanations from the failing check and redacted evidence |
| Prepare development issues | Markdown drafts with severity, fingerprint, evidence, and guardrails |
| Detect duplicate issues | SHA-256 fingerprint of check, name, file, and normalized message |
| Recommend regression tests | Per-class recommendations; failing tests stay named regressions |

## Commands

```powershell
cd partintel-qa
npm run qa:analyze -- --report reports\latest-ci.json --out reports\latest-qa.json
npm run qa:analyze -- --log path\to\failure.log --check unit
```

Known open issues can be supplied as JSON:

```json
[{ "fingerprint": "1190e3a68e2ba237", "title": "[UNIT_TEST] example", "status": "open" }]
```

## Output contract

Every analysis result includes:

- `productionCodeModified: false`
- `autoFixAllowed: false` on every defect
- redacted evidence
- founder-approval flags for security, secret, and workflow defects

## Guardrails

- No production writes
- No autonomous merge
- No autonomous deploy
- Secrets in logs are redacted before issue drafts are written
- Fixture tests cover classification, duplicate detection, and secret redaction

## What this agent does not do

- Open GitHub issues automatically
- Push commits
- Call paid AI providers
- Change Supplier Discovery source files
- Treat a drafted issue as an approved fix

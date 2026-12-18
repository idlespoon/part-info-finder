# PartIntel QA Foundation — Build 0.2.6

Local TypeScript package for CI validation, secret scanning, deterministic failure classification, root-cause grouping, GitHub Actions monitoring, founder approval queues, and daily development summaries.

This package does **not** modify production code, merge to `main`, or deploy.

## Commands

```powershell
cd partintel-qa
npm install
npm run typecheck
npm run lint
npm test
npm run build
npm run ci:validate
npm run security:scan
npm run qa:diagnose -- --report reports\latest-ci.json
npm run qa:collect-ci
npm run qa:orchestrate
npm run qa:queue
npm run qa:daily-summary
npm run qa:ops-report
```

See `docs/AUTONOMOUS_QA_OPERATIONS.md`, `docs/GITHUB_INTEGRATION.md`, and `docs/RELEASE_GOVERNANCE.md`.


Analyze a CI report:

```powershell
npm run qa:analyze -- --report reports\latest-ci.json --out reports\latest-qa.json
```

From the workspace root:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\run-local-ci.ps1
```

See `docs/QA_AGENT.md` and `docs/CI_CD.md`.

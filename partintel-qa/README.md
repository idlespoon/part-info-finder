# PartIntel QA Foundation — Build 0.2.0

Local TypeScript package for CI validation, secret scanning, and AI-assisted failure classification.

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
```

Analyze a CI report:

```powershell
npm run qa:analyze -- --report reports\latest-ci.json --out reports\latest-qa.json
```

From the workspace root:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\run-local-ci.ps1
```

See `docs/QA_AGENT.md` and `docs/CI_CD.md`.

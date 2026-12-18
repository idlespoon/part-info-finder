# Build 0.2.2 Plan — AI-assisted defect diagnosis

**Status:** Deterministic foundation implemented locally; paid AI not activated  
**Worktree:** `partintel-devops`  
**Branch:** `feature/devops-0.2.1`  
**Founder approval required before:** push, PR, n8n import, paid AI, ruleset changes, Dependabot merges

## Goal

When CI fails, produce a structured defect report that a founder can review without granting agents permission to change code, merge, or deploy.

## Pipeline

1. Detect failed local CI or GitHub Actions runs
2. Retrieve failure information and redact secrets
3. Classify the failure with deterministic rules
4. Identify likely root causes
5. Generate a structured defect report
6. Identify duplicate issues by fingerprint
7. Recommend corrective actions and regression tests
8. Prepare development tasks with owning workstream
9. Stop for founder approval before code modification or deployment

AI is reserved for a later step, and only if deterministic diagnosis leaves unclear failures.

## Implemented in this handoff

| Capability | Location |
|------------|----------|
| GitHub log prefix stripping and error extraction | `partintel-qa/src/parse.ts` |
| Failed-run parsing and read-only collection | `partintel-qa/src/github-ci.ts` |
| Structured diagnosis report | `partintel-qa/src/diagnose.ts` |
| CLI | `npm run qa:diagnose`, `npm run qa:collect-ci` |
| Fixture tests | `partintel-qa/tests/run-tests.ts` |
| Design-only n8n orchestrator | `partintel-qa/n8n/partintel-qa-orchestrator.workflow.json` |

Verified locally:

- Fixture diagnosis of the unpaired React Dependabot failure classifies as `DEPENDENCY` and assigns the MVP workstream
- Live collection diagnosed 13 failed Dependabot workflow runs without opening issues or modifying code
- TypeScript 7 failures classify as `TYPE_ERROR`
- Install / peer-dependency failures classify as `DEPENDENCY`
- Diagnosis reports set `aiUsed: false`, `productionCodeModified: false`, and `autoFixAllowed: false`

## Not implemented

- Paid or hosted AI root-cause analysis
- Automatic GitHub issue creation
- n8n import or scheduled summaries
- Automatic grouping of dozens of TypeScript errors into one parent defect
- Pushing `feature/devops-0.2.1` or opening a pull request
- Merging Dependabot PRs, including green `checkout` / `setup-node` updates

## Recommended next actions

1. Founder reviews this local DevOps worktree
2. If approved, commit and open a pull request from `feature/devops-0.2.1`
3. Leave failing Dependabot PRs open until a human decides whether to close or rebuild them as grouped updates
4. Consider the green `actions/checkout` and `actions/setup-node` PRs separately; they address the Node 20 action-runtime warning
5. Keep production deploy disabled
6. Do not import the n8n QA workflow until the founder approves localhost-only orchestration

## Guardrails

- No production Neon credentials in CI
- No autonomous merge
- No autonomous deploy
- No public n8n
- No paid AI without approval
- No changes to MVP or Supplier feature code from this workstream

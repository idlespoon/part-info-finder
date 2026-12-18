# DevOps Architecture — PartIntel Build 0.2.0

**Status:** Foundation implemented locally  
**Founder control:** Production changes, merges to `main`, and public deploys remain founder decisions  
**Remote:** [idlespoon/part-info-finder](https://github.com/idlespoon/part-info-finder) exists and was empty when inspected on 2026-12-18

## Purpose

This milestone establishes a local autonomous-development foundation:

- continuous validation
- failure classification
- issue drafting
- founder reporting
- least-privilege CI

It does not grant agents permission to merge, deploy, or modify production systems.

## Current system map

```
[Founder workstation]
  ├── partinfo-finder/          planning docs only; no Next.js source yet
  ├── partintel-automation/     local n8n + Supplier Discovery 0.1.2
  ├── partintel-qa/             TypeScript QA / CI foundation (this build)
  └── .github/workflows/        CI and security workflow definitions

[Local n8n]  127.0.0.1:5679 only
[Public site] mypartintel.com is a Squarespace "Coming Soon" page
[GitHub]     idlespoon/part-info-finder  — empty, public, no workflows executed
```

## Planes

| Plane | Responsibility | Write access |
|-------|----------------|--------------|
| Product planning | Requirements, schema, roadmap | Founder-approved docs |
| Local automation | n8n workflows, supplier staging files | Local only |
| QA foundation | Typecheck, lint, test, build, scan, classify | Local reports only |
| GitHub | Future source of truth and required checks | Not initialized from this workspace yet |
| Production | Neon, Clerk, Vercel, public catalog | Founder only |

## Validation flow

```
change
  → local CI (`scripts/run-local-ci.ps1`)
  → GitHub Actions after the repo is connected
  → QA classifier drafts issues
  → founder reviews
  → founder merges / deploys
```

Agents may classify failures and draft issues. They may not modify production code from those drafts.

## What this architecture refuses

- Production database credentials in CI
- Autonomous merge into `main`
- Autonomous production deployment
- Public exposure of local n8n
- Paid review or security products without founder approval

## Related documents

- [CI_CD.md](./CI_CD.md)
- [QA_AGENT.md](./QA_AGENT.md)
- [AUTONOMOUS_DEVELOPMENT.md](./AUTONOMOUS_DEVELOPMENT.md)
- [BUILD_0.2.0_REPORT.md](./BUILD_0.2.0_REPORT.md)

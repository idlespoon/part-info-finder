# Dependabot policy — Build 0.2.5

Dependabot remains enabled. Major updates that currently break required CI stay ignored until a coordinated, founder-approved upgrade.

## Allowed updates

- Patch and minor updates
- GitHub Actions major updates that already passed CI (`actions/checkout`, `actions/setup-node`)
- Package updates that keep required pairs together

## Held major updates

| Package | Directory | Reason |
|---------|-----------|--------|
| `typescript` `>=7` | `/partintel-qa` | TypeScript 7 no longer auto-includes Node globals; current QA tsconfig and `@typescript-eslint` 7.18 are aligned with TypeScript 5.x |
| `eslint` major | `/partintel-qa`, `/partinfo-finder` | ESLint 10 conflicts with the current lint toolchain |
| `@typescript-eslint/*` major | `/partintel-qa` | typescript-eslint 8 requires a newer ESLint major than 8.57.1 |
| `eslint-config-next` major | `/partinfo-finder` | Config 16 does not match Next.js 15.5.31 |

## Paired packages

`react`, `react-dom`, `@types/react`, and `@types/react-dom` are grouped in `/partinfo-finder`. Dependabot must not open a pull request that bumps only one package in that set.

## Operating rules

- Do not merge a Dependabot pull request that fails required checks
- Do not auto-merge any dependency pull request
- Revisit a held major only on a dedicated compatibility branch with passing typecheck, lint, tests, and build
- Keep production deploys and `main` merges founder-controlled

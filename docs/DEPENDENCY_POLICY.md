# Dependency policy — Build 0.2.5

Dependabot stays enabled. Updates that break required CI, split required package pairs, or need a security review are not merged automatically.

The machine-readable holds live in [`.github/dependabot.yml`](../.github/dependabot.yml). The earlier narrative policy remains in [DEPENDABOT_POLICY.md](./DEPENDABOT_POLICY.md).

## Classification

Each Dependabot pull request is classified as one of:

| Class | Meaning |
|-------|---------|
| `OBSOLETE` | The pull request is no longer open |
| `BLOCKED_BY_POLICY` | The update is held or splits a required pair |
| `REQUIRES_SECURITY_REVIEW` | The update is a security update, or a held package still has moderate-or-higher local audit findings |
| `STILL_RELEVANT` | The update is not held and still needs ordinary review |

Security updates are never recommended for automatic closure.

## Holds

| Package | Directory | Rule |
|---------|-----------|------|
| `typescript` `>=7` | `/partintel-qa` | Held until the QA compiler toolchain is compatible |
| `eslint` major | `/partintel-qa`, `/partinfo-finder` | Held because ESLint 10 conflicts with the current lint toolchain |
| `@typescript-eslint/*` major | `/partintel-qa` | Held because version 8 requires a newer ESLint major |
| `eslint-config-next` major | `/partinfo-finder` | Held because config 16 does not match Next.js 15 |

`react`, `react-dom`, `@types/react`, and `@types/react-dom` are grouped in `/partinfo-finder`.

## Review of pull requests #3–#11

These pull requests were open and unlabeled when Build 0.2.5 started. Dependabot alerts remain disabled for the repository (`HTTP 403`), so classification used titles, labels, bodies, required checks, and local `npm audit`.

| PR | Package | Classification at review | Close recommendation |
|----|---------|--------------------------|----------------------|
| #3 | eslint 10 in `/partintel-qa` | `REQUIRES_SECURITY_REVIEW` | Do not close without review; current eslint tree has moderate audit findings |
| #4 | react-dom only | `BLOCKED_BY_POLICY` | Close only after authorization |
| #5 | typescript 7 | `BLOCKED_BY_POLICY` | Close only after authorization |
| #7 | eslint-config-next 16 | `BLOCKED_BY_POLICY` | Close only after authorization; the web audit did not list this package |
| #8 | typescript-eslint parser 8 | `REQUIRES_SECURITY_REVIEW` | Do not close without review |
| #9 | eslint 10 in `/partinfo-finder` | `REQUIRES_SECURITY_REVIEW` | Do not close without review |
| #10 | typescript-eslint plugin 8 | `REQUIRES_SECURITY_REVIEW` | Do not close without review |
| #11 | react only | `BLOCKED_BY_POLICY` | Close only after authorization |

This agent did not close any of those pull requests.

After PR #14 was merged by `idlespoon` at `2026-12-18T19:18:52Z`, Dependabot closed #3, #4, #5, #7, #8, #9, #10, #11, and #12 without merging them. Current state for those pull requests is `OBSOLETE` because they are no longer open.

## Current open dependency pull requests

At the latest live poll, open dependency pull requests were #1, #2, #6, and #16–#22. They are `STILL_RELEVANT` unless required checks fail or remain pending. Founder approval is still required before merge.

## Operating rules

- Do not merge a Dependabot pull request that fails required checks
- Do not auto-merge any dependency pull request
- Do not close a security update automatically
- Revisit a held major only on a dedicated compatibility branch
- Keep `main` merges and production deploys founder-controlled

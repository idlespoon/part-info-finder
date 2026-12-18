import { fingerprintFailure } from './fingerprint';
import { redactSecrets } from './redact';
import type { ClassifiedDefect, DefectClass, FailureEvent, Severity } from './types';

interface Rule {
  defectClass: DefectClass;
  severity: Severity;
  match: (failure: FailureEvent) => boolean;
  rootCause: (failure: FailureEvent) => string;
  regressions: (failure: FailureEvent) => string[];
  approval: boolean;
}

const RULES: Rule[] = [
  {
    defectClass: 'SECRET_EXPOSURE',
    severity: 'critical',
    match: (failure) =>
      (failure.check === 'secrets' &&
        !/^TS\d+$/i.test(failure.name) &&
        !/error ts\d+|\bTS\d{4}\b|eresolve|cannot find module|failed to compile/i.test(failure.message)) ||
      /secret-like value|credential file|private key|token leaked|\.env file/i.test(failure.message),
    rootCause: () =>
      'A secret-like value or credential file is present in a location that CI or logs could expose.',
    regressions: () => [
      'Add a secret-scan fixture that fails when a sample token is written outside gitignored env files.',
      'Confirm CI logs redact tokens, connection strings, and private keys.',
    ],
    approval: true,
  },
  {
    defectClass: 'DEPENDENCY',
    severity: 'high',
    match: (failure) =>
      /incompatible react versions|eresolve could not resolve|conflicting peer dependency/i.test(failure.message),
    rootCause: (failure) =>
      `A dependency version or peer-dependency mismatch blocked the check: ${redactSecrets(failure.message).slice(0, 180)}`,
    regressions: () => [
      'Keep paired packages such as react and react-dom on the same version.',
      'Review Dependabot pull requests that bump only one package in a required pair.',
    ],
    approval: false,
  },
  {
    defectClass: 'SECURITY',
    severity: 'high',
    match: (failure) =>
      (failure.check === 'security' && !/eresolve|cannot find module|lockfile/i.test(failure.message)) ||
      (/vulnerabilit|advisory|cve-/i.test(failure.message) && !/eresolve/i.test(failure.message)),
    rootCause: (failure) =>
      `Dependency or configuration security check failed: ${redactSecrets(failure.message).slice(0, 180)}`,
    regressions: () => [
      'Keep npm audit in CI at high severity without requiring production credentials.',
      'Add a lockfile review step when dependencies change.',
    ],
    approval: true,
  },
  {
    defectClass: 'DEPENDENCY',
    severity: 'high',
    match: (failure) =>
      failure.check === 'install' ||
      /npm err|cannot find module|lockfile|eresolve|enoent.*package/i.test(failure.message),
    rootCause: () =>
      'Dependency installation failed. The lockfile, Node version, or package registry response is the most likely cause.',
    regressions: () => [
      'Pin Node in CI and keep package-lock.json committed.',
      'Add a clean-install job that starts from an empty node_modules directory.',
    ],
    approval: false,
  },
  {
    defectClass: 'TYPE_ERROR',
    severity: 'high',
    match: (failure) =>
      failure.check === 'typecheck' || /^TS\d+$/i.test(failure.name) || /error ts\d+|\bTS\d{4}\b/i.test(failure.message),
    rootCause: (failure) =>
      failure.file
        ? `TypeScript rejected ${failure.file}${failure.line ? `:${failure.line}` : ''}.`
        : 'TypeScript type checking failed. The compiler output identifies the mismatched types.',
    regressions: (failure) => [
      `Add or extend a type-level or unit test covering ${failure.file || 'the failing module'}.`,
      'Keep tsc --noEmit as a required CI check.',
    ],
    approval: false,
  },
  {
    defectClass: 'LINT',
    severity: 'medium',
    match: (failure) => failure.check === 'lint' || /eslint|lint error/i.test(failure.message),
    rootCause: (failure) =>
      `Lint rule failed${failure.file ? ` in ${failure.file}` : ''}: ${redactSecrets(failure.message).slice(0, 160)}`,
    regressions: () => [
      'Keep ESLint as a required CI check.',
      'Add a fixture that reproduces the failing lint rule if the rule guards a recurring defect.',
    ],
    approval: false,
  },
  {
    defectClass: 'UNIT_TEST',
    severity: 'high',
    match: (failure) =>
      failure.check === 'unit' ||
      failure.check === 'automation' ||
      /^fail\b/i.test(failure.name) ||
      /assertion failed|expected .* got/i.test(failure.message),
    rootCause: (failure) =>
      `Test "${failure.name}" failed. The assertion message is the first place to inspect; production data is not required.`,
    regressions: (failure) => [
      `Keep "${failure.name}" as a named regression test.`,
      'If the failure is environmental, isolate the fixture so the test does not depend on local n8n, Neon, or Clerk.',
    ],
    approval: false,
  },
  {
    defectClass: 'BUILD',
    severity: 'high',
    match: (failure) => failure.check === 'build' || /failed to compile|build error|next build/i.test(failure.message),
    rootCause: () =>
      'The application or QA package build failed after install. Type errors, missing files, or environment assumptions are the usual causes.',
    regressions: () => [
      'Keep a clean CI build with no production database credentials.',
      'Add a smoke compile of every package that emits artifacts.',
    ],
    approval: false,
  },
  {
    defectClass: 'CONFIGURATION',
    severity: 'high',
    match: (failure) =>
      failure.check === 'workflow' || /workflow|github actions|permission/i.test(failure.message),
    rootCause: () =>
      'CI configuration is missing a required check, uses excessive permissions, or references a deploy/merge action.',
    regressions: () => [
      'Validate workflow files for least-privilege permissions and absence of deploy jobs.',
    ],
    approval: true,
  },
  {
    defectClass: 'ENVIRONMENT',
    severity: 'medium',
    match: (failure) =>
      /econnrefused|enotfound|docker|network|timed out|node version/i.test(failure.message),
    rootCause: () =>
      'The failure looks environmental: runtime version, local service, or network dependency rather than product logic.',
    regressions: () => [
      'Keep CI independent of local n8n, Neon, and Clerk.',
      'Record Node and OS versions in the CI report.',
    ],
    approval: false,
  },
];

export function classifyFailure(failure: FailureEvent): ClassifiedDefect {
  const safe: FailureEvent = {
    ...failure,
    message: redactSecrets(failure.message),
    raw: failure.raw ? redactSecrets(failure.raw) : undefined,
  };
  const rule = RULES.find((item) => item.match(safe));
  const defectClass = rule ? rule.defectClass : 'UNKNOWN';
  const fingerprint = fingerprintFailure({
    check: safe.check,
    name: safe.name,
    message: safe.message,
    file: safe.file,
  });

  return {
    fingerprint,
    defectClass,
    severity: rule ? rule.severity : 'medium',
    title: `[${defectClass}] ${safe.name}`,
    likelyRootCause: rule
      ? rule.rootCause(safe)
      : 'No classifier rule matched. Inspect the redacted failure message and the owning check.',
    evidence: [safe.message, safe.file ? `file=${safe.file}` : '', safe.raw || ''].filter(Boolean),
    recommendedRegressionTests: rule
      ? rule.regressions(safe)
      : ['Add a focused regression test that reproduces this failure with fixtures only.'],
    requiresFounderApproval: rule ? rule.approval : true,
    autoFixAllowed: false,
  };
}

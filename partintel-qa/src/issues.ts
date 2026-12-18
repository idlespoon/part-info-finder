import { redactSecrets } from './redact';
import type { ClassifiedDefect, IssueDraft, KnownIssue } from './types';

export function findDuplicate(defect: ClassifiedDefect, known: KnownIssue[]): KnownIssue | undefined {
  return known.find((issue) => issue.fingerprint === defect.fingerprint && issue.status === 'open');
}

export function draftIssue(defect: ClassifiedDefect, known: KnownIssue[]): IssueDraft {
  const duplicate = findDuplicate(defect, known);
  const body = [
    '## Summary',
    redactSecrets(defect.title),
    '',
    '## Classification',
    `- Class: ${defect.defectClass}`,
    `- Severity: ${defect.severity}`,
    `- Fingerprint: ${defect.fingerprint}`,
    `- Auto-fix allowed: no`,
    `- Founder approval required: ${defect.requiresFounderApproval ? 'yes' : 'no'}`,
    '',
    '## Likely root cause',
    redactSecrets(defect.likelyRootCause),
    '',
    '## Evidence',
    ...defect.evidence.map((item) => `- ${redactSecrets(item)}`),
    '',
    '## Recommended regression tests',
    ...defect.recommendedRegressionTests.map((item) => `- ${item}`),
    '',
    '## Guardrails',
    '- Do not modify production code from this issue automatically.',
    '- Do not merge to main without founder review.',
    '- Do not deploy to production from this issue.',
    duplicate ? `- Duplicate of open issue: ${duplicate.title}` : '- No open duplicate found.',
  ].join('\n');

  return {
    fingerprint: defect.fingerprint,
    title: redactSecrets(defect.title),
    body,
    labels: ['qa', defect.defectClass.toLowerCase(), defect.severity],
    duplicateOf: duplicate ? duplicate.fingerprint : undefined,
  };
}

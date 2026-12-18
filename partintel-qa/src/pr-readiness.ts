export const REQUIRED_CHECKS = [
  'QA foundation',
  'Automation unit tests',
  'Next.js application',
  'Dependency security scanning',
  'Secret and workflow controls',
];

export interface PullRequestCheck {
  name: string;
  conclusion?: string | null;
  status?: string;
}

export interface PullRequestSnapshot {
  number: number;
  title: string;
  state: string;
  isDraft?: boolean;
  mergeable?: string;
  headRefName?: string;
  checks: PullRequestCheck[];
}

export type ReadinessState = 'merge-ready' | 'blocked' | 'draft' | 'closed';

export interface PullRequestReadiness {
  number: number;
  title: string;
  readiness: ReadinessState;
  missingChecks: string[];
  failingChecks: string[];
  pendingChecks: string[];
  reason: string;
}

export function evaluatePullRequestReadiness(pr: PullRequestSnapshot): PullRequestReadiness {
  if ((pr.state || '').toUpperCase() !== 'OPEN') {
    return {
      number: pr.number,
      title: pr.title,
      readiness: 'closed',
      missingChecks: [],
      failingChecks: [],
      pendingChecks: [],
      reason: 'The pull request is not open.',
    };
  }
  if (pr.isDraft) {
    return {
      number: pr.number,
      title: pr.title,
      readiness: 'draft',
      missingChecks: [],
      failingChecks: [],
      pendingChecks: [],
      reason: 'Draft pull requests are not merge-ready.',
    };
  }

  const byName = new Map(pr.checks.map((check) => [check.name, check]));
  const missingChecks = REQUIRED_CHECKS.filter((name) => !byName.has(name));
  const failingChecks = REQUIRED_CHECKS.filter((name) => {
    const check = byName.get(name);
    return Boolean(check && check.conclusion && check.conclusion.toUpperCase() !== 'SUCCESS');
  });
  const pendingChecks = REQUIRED_CHECKS.filter((name) => {
    const check = byName.get(name);
    return Boolean(check && (!check.conclusion || (check.status && check.status.toUpperCase() !== 'COMPLETED')));
  });

  const mergeBlocked = Boolean(pr.mergeable && pr.mergeable.toUpperCase() !== 'MERGEABLE');
  if (failingChecks.length || missingChecks.length || pendingChecks.length || mergeBlocked) {
    return {
      number: pr.number,
      title: pr.title,
      readiness: 'blocked',
      missingChecks,
      failingChecks,
      pendingChecks,
      reason: mergeBlocked
        ? pr.mergeable === 'CONFLICTING'
          ? 'The pull request has merge conflicts.'
          : `GitHub mergeability is ${pr.mergeable}.`
        : 'Required checks are missing, pending, or failing.',
    };
  }

  return {
    number: pr.number,
    title: pr.title,
    readiness: 'merge-ready',
    missingChecks: [],
    failingChecks: [],
    pendingChecks: [],
    reason: 'Required checks succeeded and the pull request is mergeable. Founder approval is still required before merge.',
  };
}

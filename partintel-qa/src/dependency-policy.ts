export type DependencyClassification =
  | 'OBSOLETE'
  | 'BLOCKED_BY_POLICY'
  | 'REQUIRES_SECURITY_REVIEW'
  | 'STILL_RELEVANT';

export interface DependencyPullRequest {
  number: number;
  title: string;
  state?: string;
  files?: string[];
  body?: string;
  labels?: string[];
  failingChecks?: string[];
  currentAuditSeverity?: 'none' | 'low' | 'moderate' | 'high' | 'critical';
  auditUnavailable?: boolean;
}

export interface ClassifiedDependencyPr {
  number: number;
  title: string;
  classification: DependencyClassification;
  packageName: string;
  reason: string;
  recommendClose: boolean;
  securityUpdate: boolean;
}

const HELD_MAJORS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /typescript from .+ to 7\./i, reason: 'TypeScript 7 is held until the QA compiler toolchain is compatible.' },
  { pattern: /eslint from .+ to 10\./i, reason: 'ESLint 10 is held because it conflicts with the current lint toolchain.' },
  { pattern: /typescript-eslint\/(?:eslint-plugin|parser) from .+ to 8\./i, reason: 'typescript-eslint 8 is held because it requires a newer ESLint major.' },
  { pattern: /eslint-config-next from .+ to 16\./i, reason: 'eslint-config-next 16 is held because the app is on Next.js 15.' },
];

function packageNameFromTitle(title: string): string {
  const bump = title.match(/Bump (.+?) from /i);
  return bump ? bump[1] : title;
}

function isSecurityUpdate(pr: DependencyPullRequest): boolean {
  const labels = (pr.labels || []).join(' ').toLowerCase();
  const body = pr.body || '';
  if (/\bsecurity\b/.test(labels)) return true;
  return / GHSA-| CVE-|dependabot security update/i.test(body);
}

export function classifyDependencyPullRequest(pr: DependencyPullRequest): ClassifiedDependencyPr {
  const packageName = packageNameFromTitle(pr.title);
  const securityUpdate = isSecurityUpdate(pr);
  if ((pr.state || 'OPEN').toUpperCase() !== 'OPEN') {
    return {
      number: pr.number,
      title: pr.title,
      classification: 'OBSOLETE',
      packageName,
      reason: 'The pull request is no longer open.',
      recommendClose: false,
      securityUpdate,
    };
  }

  if (securityUpdate) {
    return {
      number: pr.number,
      title: pr.title,
      classification: 'REQUIRES_SECURITY_REVIEW',
      packageName,
      reason: 'This is a Dependabot security update and must not be closed automatically.',
      recommendClose: false,
      securityUpdate,
    };
  }

  if (/react-dom from /i.test(pr.title) || /Bump react from /i.test(pr.title)) {
    return {
      number: pr.number,
      title: pr.title,
      classification: 'BLOCKED_BY_POLICY',
      packageName,
      reason: 'React and react-dom must move together. This pull request bumps only one package in the pair.',
      recommendClose: true,
      securityUpdate,
    };
  }

  const held = HELD_MAJORS.find((item) => item.pattern.test(pr.title));
  if (held) {
    if (pr.auditUnavailable) {
      return {
        number: pr.number,
        title: pr.title,
        classification: 'REQUIRES_SECURITY_REVIEW',
        packageName,
        reason: `${held.reason} Local audit data was unavailable, so close only after security review.`,
        recommendClose: false,
        securityUpdate,
      };
    }
    const audit = pr.currentAuditSeverity || 'none';
    if (audit === 'moderate' || audit === 'high' || audit === 'critical') {
      return {
        number: pr.number,
        title: pr.title,
        classification: 'REQUIRES_SECURITY_REVIEW',
        packageName,
        reason: `${held.reason} The current package tree also has ${audit} audit findings, so close only after security review.`,
        recommendClose: false,
        securityUpdate,
      };
    }
    return {
      number: pr.number,
      title: pr.title,
      classification: 'BLOCKED_BY_POLICY',
      packageName,
      reason: held.reason,
      recommendClose: true,
      securityUpdate,
    };
  }

  return {
    number: pr.number,
    title: pr.title,
    classification: 'STILL_RELEVANT',
    packageName,
    reason: 'The update is not held by current policy and still needs ordinary review.',
    recommendClose: false,
    securityUpdate,
  };
}

export function classifyDependencyPullRequests(prs: DependencyPullRequest[]): ClassifiedDependencyPr[] {
  return prs.map(classifyDependencyPullRequest);
}

import { createHash } from 'crypto';
import { normalizeText } from './fingerprint';
import type { MonitoredRun } from './monitor';
import type { ClassifiedDefect, DefectClass, Severity } from './types';

export interface RootCauseContext {
  workflow?: string;
  job?: string;
  branch?: string;
  title?: string;
  runId?: number;
}

export interface RootCauseGroup {
  rootCauseId: string;
  rank: number;
  signature: string;
  rootCause: string;
  defectClass: DefectClass;
  severity: Severity;
  dependency?: string;
  module: string;
  workflows: string[];
  jobs: string[];
  runIds: number[];
  branches: string[];
  titles: string[];
  fingerprints: string[];
  evidence: string[];
  errorCodes: string[];
  files: string[];
  occurrenceCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface RootCauseReport {
  generatedAt: string;
  milestone: '0.2.4';
  failedRuns: number;
  defectCount: number;
  groupCount: number;
  groups: RootCauseGroup[];
}

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

function unique(values: Array<string | undefined>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value && value.trim())))];
}

function uniqueNumbers(values: Array<number | undefined>): number[] {
  return [...new Set(values.filter((value): value is number => typeof value === 'number'))];
}

export function moduleFromContext(context: RootCauseContext = {}, extra = ''): string {
  const blob = `${context.branch || ''} ${context.title || ''} ${context.job || ''} ${context.workflow || ''} ${extra}`.toLowerCase();
  if (blob.includes('partinfo-finder/') || blob.includes('partinfo-finder\\')) return 'partinfo-finder';
  if (blob.includes('partintel-automation/') || blob.includes('partintel-automation\\')) return 'partintel-automation';
  if (blob.includes('partintel-qa/') || blob.includes('partintel-qa\\')) return 'partintel-qa';
  if (blob.includes('partintel-qa') || blob.includes('qa foundation')) return 'partintel-qa';
  if (blob.includes('partinfo-finder') || blob.includes('next.js')) return 'partinfo-finder';
  if (blob.includes('partintel-automation') || blob.includes('supplier')) return 'partintel-automation';
  return 'repository';
}

export function dependencyFromContext(context: RootCauseContext = {}): string | undefined {
  const title = context.title || '';
  const bump = title.match(/Bump (.+?) from /i);
  if (bump) return bump[1].replace(/^@/, '').trim();
  const branch = context.branch || '';
  const dependabot = branch.match(/dependabot\/(?:npm_and_yarn|github_actions)\/(?:[^/]+\/)?(.+)$/i);
  if (dependabot) {
    return dependabot[1].replace(/-\d[\w.-]*$/, '').replace(/-/g, '/');
  }
  return undefined;
}

function blobOf(defect: ClassifiedDefect, context: RootCauseContext): string {
  return [defect.title, defect.likelyRootCause, ...(defect.evidence || []), context.branch, context.title, context.job, context.workflow]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function errorCodesFrom(defect: ClassifiedDefect): string[] {
  const matches = `${defect.title} ${defect.evidence.join(' ')}`.match(/\bTS\d{4}\b/g) || [];
  return unique(matches);
}

function filesFrom(defect: ClassifiedDefect): string[] {
  return unique(
    defect.evidence
      .map((item) => {
        const file = item.match(/file=([^\s]+)/);
        return file ? file[1] : undefined;
      })
      .concat(defect.evidence.join(' ').match(/[\w./-]+\.(?:ts|tsx|js|jsx)/g) || [])
  );
}

function jobFrom(defect: ClassifiedDefect, context: RootCauseContext): string | undefined {
  if (context.job) return context.job;
  const tagged = defect.evidence.join(' ').match(/\[([^\]]+)\]/);
  return tagged ? tagged[1] : undefined;
}

export function rootCauseSignature(defect: ClassifiedDefect, context: RootCauseContext = {}): {
  signature: string;
  rootCause: string;
  dependency?: string;
  module: string;
} {
  const blob = blobOf(defect, context);
  const moduleName = moduleFromContext(context, blob);
  const dependency = dependencyFromContext(context);
  const dependabot = Boolean(dependency) || /dependabot|bump .+ from /i.test(`${context.branch || ''} ${context.title || ''}`);

  if (dependabot && dependency) {
    if (/typescript/i.test(dependency) && !/eslint/i.test(dependency)) {
      const typescript7 = /(?:to 7\.|typescript-7)/i.test(`${context.title || ''} ${context.branch || ''}`);
      return {
        signature: typescript7
          ? `dependabot:${dependency}:${moduleName}:compiler-compatibility`
          : `dependabot:${dependency}:${moduleName}:compiler-upgrade`,
        rootCause: typescript7
          ? 'TypeScript 7 no longer auto-includes Node globals. The QA tsconfig does not set "types": ["node"], so one compiler bump produces many missing-name errors.'
          : `The TypeScript bump in ${moduleName} failed required CI. Inspect the compiler errors before any upgrade.`,
        dependency,
        module: moduleName,
      };
    }
    if (/^react(-dom)?$/i.test(dependency) || /react-dom|\/react-/.test(`${context.branch || ''} ${dependency}`)) {
      return {
        signature: `dependabot:react-pair:${moduleName}:version-mismatch`,
        rootCause:
          'React and react-dom must stay on the exact same version. This Dependabot pull request bumps only one package in the pair.',
        dependency,
        module: moduleName,
      };
    }
    if (/typescript-eslint/i.test(dependency)) {
      return {
        signature: `dependabot:typescript-eslint:${moduleName}:peer-dependency`,
        rootCause: `typescript-eslint 8 requires a newer ESLint major than the currently pinned eslint 8 toolchain in ${moduleName}.`,
        dependency: 'typescript-eslint',
        module: moduleName,
      };
    }
    if (/^eslint$/i.test(dependency) || /eslint-config-next/i.test(dependency)) {
      return {
        signature: `dependabot:${dependency}:${moduleName}:peer-dependency`,
        rootCause: `The ${dependency} bump conflicts with the currently pinned lint toolchain peers in ${moduleName}.`,
        dependency,
        module: moduleName,
      };
    }
    if (/eresolve|peer dependenc|conflicting peer/i.test(blob)) {
      return {
        signature: `dependabot:${dependency}:${moduleName}:peer-dependency`,
        rootCause: `The ${dependency} bump conflicts with currently installed peer dependencies in ${moduleName}.`,
        dependency,
        module: moduleName,
      };
    }
    return {
      signature: `dependabot:${dependency}:${moduleName}:${defect.defectClass.toLowerCase()}`,
      rootCause: defect.likelyRootCause,
      dependency,
      module: moduleName,
    };
  }

  if (
    defect.defectClass === 'TYPE_ERROR' &&
    (/cannot find name '(?:fs|path|process|console|__dirname|crypto|child_process|assert|os)'/i.test(blob) ||
      /\bTS2591\b|\bTS2584\b|\bTS2304\b/.test(blob))
  ) {
    return {
      signature: `type-error:missing-node-globals:${moduleName}`,
      rootCause:
        'Type checking cannot resolve Node globals. This is one compiler-configuration issue, not a separate defect per missing name.',
      dependency,
      module: moduleName,
    };
  }

  if (/incompatible react versions/i.test(blob)) {
    return {
      signature: `dependency:react-pair:${moduleName}:version-mismatch`,
      rootCause: 'React and react-dom versions do not match.',
      dependency: dependency || 'react',
      module: moduleName,
    };
  }

  if (/eresolve could not resolve|conflicting peer dependency/i.test(blob)) {
    return {
      signature: `dependency:eresolve:${moduleName}:${normalizeText(dependency || defect.title).slice(0, 80)}`,
      rootCause: 'npm could not resolve a compatible dependency graph because of a peer-dependency conflict.',
      dependency,
      module: moduleName,
    };
  }

  return {
    signature: `${defect.defectClass.toLowerCase()}:${moduleName}:${normalizeText(defect.title).slice(0, 80)}`,
    rootCause: defect.likelyRootCause,
    dependency,
    module: moduleName,
  };
}

export function rootCauseIdFor(signature: string, moduleName: string): string {
  return createHash('sha256').update(`${signature}|${moduleName}`).digest('hex').slice(0, 16);
}

function emptyGroup(
  id: string,
  signature: string,
  rootCause: string,
  defect: ClassifiedDefect,
  dependency: string | undefined,
  moduleName: string,
  seenAt: string
): RootCauseGroup {
  return {
    rootCauseId: id,
    rank: 0,
    signature,
    rootCause,
    defectClass: defect.defectClass,
    severity: defect.severity,
    dependency,
    module: moduleName,
    workflows: [],
    jobs: [],
    runIds: [],
    branches: [],
    titles: [],
    fingerprints: [],
    evidence: [],
    errorCodes: [],
    files: [],
    occurrenceCount: 0,
    firstSeenAt: seenAt,
    lastSeenAt: seenAt,
  };
}

function mergeInto(group: RootCauseGroup, defect: ClassifiedDefect, context: RootCauseContext, seenAt: string): void {
  group.occurrenceCount += 1;
  group.lastSeenAt = seenAt;
  if (SEVERITY_RANK[defect.severity] > SEVERITY_RANK[group.severity]) {
    group.severity = defect.severity;
  }
  group.workflows = unique([...group.workflows, context.workflow]);
  group.jobs = unique([...group.jobs, jobFrom(defect, context)]);
  group.runIds = uniqueNumbers([...group.runIds, context.runId]);
  group.branches = unique([...group.branches, context.branch]);
  group.titles = unique([...group.titles, context.title]);
  group.fingerprints = unique([...group.fingerprints, defect.fingerprint]);
  group.errorCodes = unique([...group.errorCodes, ...errorCodesFrom(defect)]);
  group.files = unique([...group.files, ...filesFrom(defect)]);
  const evidence = [defect.title, ...defect.evidence].map((item) => item.trim()).filter(Boolean);
  for (const item of evidence) {
    if (!group.evidence.includes(item) && group.evidence.length < 40) {
      group.evidence.push(item);
    }
  }
}

export function groupClassifiedDefects(
  defects: ClassifiedDefect[],
  context: RootCauseContext = {},
  seenAt = new Date().toISOString()
): RootCauseGroup[] {
  const groups = new Map<string, RootCauseGroup>();
  for (const defect of defects) {
    const classified = rootCauseSignature(defect, context);
    const id = rootCauseIdFor(classified.signature, classified.module);
    const group =
      groups.get(id) ||
      emptyGroup(id, classified.signature, classified.rootCause, defect, classified.dependency, classified.module, seenAt);
    mergeInto(group, defect, context, seenAt);
    groups.set(id, group);
  }
  return rankRootCauseGroups([...groups.values()]);
}

export function groupMonitorFailures(runs: MonitoredRun[], seenAt = new Date().toISOString()): RootCauseReport {
  const groups = new Map<string, RootCauseGroup>();
  let defectCount = 0;

  for (const run of runs) {
    if (!run.failed || !run.diagnosis) continue;
    for (const defect of run.diagnosis.defects) {
      defectCount += 1;
      const context: RootCauseContext = {
        workflow: run.name,
        branch: run.branch,
        title: run.title,
        runId: run.runId,
      };
      const classified = rootCauseSignature(defect, context);
      const id = rootCauseIdFor(classified.signature, classified.module);
      const group =
        groups.get(id) ||
        emptyGroup(id, classified.signature, classified.rootCause, defect, classified.dependency, classified.module, seenAt);
      mergeInto(group, defect, context, seenAt);
      groups.set(id, group);
    }
  }

  const ranked = rankRootCauseGroups([...groups.values()]);
  return {
    generatedAt: seenAt,
    milestone: '0.2.4',
    failedRuns: runs.filter((run) => run.failed).length,
    defectCount,
    groupCount: ranked.length,
    groups: ranked,
  };
}

export function rankRootCauseGroups(groups: RootCauseGroup[]): RootCauseGroup[] {
  return [...groups]
    .sort((left, right) => {
      const severity = SEVERITY_RANK[right.severity] - SEVERITY_RANK[left.severity];
      if (severity !== 0) return severity;
      if (right.occurrenceCount !== left.occurrenceCount) return right.occurrenceCount - left.occurrenceCount;
      if (right.runIds.length !== left.runIds.length) return right.runIds.length - left.runIds.length;
      return left.signature.localeCompare(right.signature);
    })
    .map((group, index) => ({ ...group, rank: index + 1 }));
}

export function evidenceKeysFor(group: RootCauseGroup): string[] {
  return unique([...group.fingerprints, ...group.errorCodes, ...group.files, ...group.workflows, ...group.branches]).sort();
}

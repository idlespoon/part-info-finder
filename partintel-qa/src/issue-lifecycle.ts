import type { RootCauseGroup, RootCauseReport } from './root-cause';

export type IssueLifecycleStatus = 'open' | 'resolved';

export interface TrackedIssue {
  rootCauseId: string;
  signature: string;
  severity: string;
  status: IssueLifecycleStatus;
  firstSeenAt: string;
  lastSeenAt: string;
  occurrenceCount: number;
  resolvedAt?: string;
}

export interface IssueLifecycleReport {
  generatedAt: string;
  open: TrackedIssue[];
  resolved: TrackedIssue[];
  newFailures: TrackedIssue[];
  resolvedThisPoll: TrackedIssue[];
}

export function updateIssueLifecycle(
  previous: TrackedIssue[] = [],
  current: RootCauseReport,
  now = new Date().toISOString()
): IssueLifecycleReport {
  const previousById = new Map(previous.map((issue) => [issue.rootCauseId, issue]));
  const currentIds = new Set(current.groups.map((group) => group.rootCauseId));
  const open: TrackedIssue[] = [];
  const newFailures: TrackedIssue[] = [];

  for (const group of current.groups) {
    const existing = previousById.get(group.rootCauseId);
    const tracked: TrackedIssue = {
      rootCauseId: group.rootCauseId,
      signature: group.signature,
      severity: group.severity,
      status: 'open',
      firstSeenAt: existing?.firstSeenAt || group.firstSeenAt || now,
      lastSeenAt: now,
      occurrenceCount: group.occurrenceCount,
    };
    open.push(tracked);
    if (!existing || existing.status === 'resolved') {
      newFailures.push(tracked);
    }
  }

  const resolved: TrackedIssue[] = previous
    .filter((issue) => issue.status === 'resolved' && !currentIds.has(issue.rootCauseId))
    .map((issue) => ({ ...issue }));
  const resolvedThisPoll: TrackedIssue[] = [];

  for (const issue of previous) {
    if (issue.status === 'open' && !currentIds.has(issue.rootCauseId)) {
      const closed = { ...issue, status: 'resolved' as const, resolvedAt: now };
      resolved.push(closed);
      resolvedThisPoll.push(closed);
    }
  }

  return {
    generatedAt: now,
    open,
    resolved,
    newFailures,
    resolvedThisPoll,
  };
}

export function issuesFromRootCauses(groups: RootCauseGroup[], now = new Date().toISOString()): TrackedIssue[] {
  return groups.map((group) => ({
    rootCauseId: group.rootCauseId,
    signature: group.signature,
    severity: group.severity,
    status: 'open',
    firstSeenAt: group.firstSeenAt || now,
    lastSeenAt: group.lastSeenAt || now,
    occurrenceCount: group.occurrenceCount,
  }));
}

import type { DevelopmentTask, KnownIssue } from './types';
import { evidenceKeysFor, type RootCauseGroup } from './root-cause';

export type ApprovalAction =
  | 'review-defect'
  | 'code-change'
  | 'pull-request'
  | 'merge'
  | 'deploy'
  | 'n8n-import'
  | 'paid-ai'
  | 'cursor-cloud-agent';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'superseded';
export type ResolutionStatus = 'open' | 'resolved' | 'superseded';

export interface ApprovalItem {
  id: string;
  fingerprint?: string;
  rootCauseId?: string;
  action: ApprovalAction;
  title: string;
  owningWorkstream?: string;
  status: ApprovalStatus;
  requiresFounderApproval: true;
  autoApproved: false;
  createdAt: string;
  decidedAt?: string;
  decisionNote?: string;
  evidence?: string[];
  evidenceKeys?: string[];
  fingerprints?: string[];
  occurrenceCount?: number;
  recurrenceCount?: number;
  lastSeenAt?: string;
  resolutionStatus?: ResolutionStatus;
  workflows?: string[];
  jobs?: string[];
  runIds?: number[];
  reopenedAt?: string;
}

export interface ApprovalQueue {
  generatedAt: string;
  autoApprove: false;
  items: ApprovalItem[];
}

const BLOCKED_AUTONOMOUS_ACTIONS: ApprovalAction[] = [
  'code-change',
  'pull-request',
  'merge',
  'deploy',
  'n8n-import',
  'paid-ai',
  'cursor-cloud-agent',
];

export function createApprovalQueue(existing: ApprovalItem[] = []): ApprovalQueue {
  return {
    generatedAt: new Date().toISOString(),
    autoApprove: false,
    items: existing,
  };
}

export function enqueueDefectReviews(queue: ApprovalQueue, tasks: DevelopmentTask[], known: KnownIssue[] = []): ApprovalQueue {
  for (const task of tasks) {
    const fingerprint = task.id.replace(/^task-/, '').replace(/-\d+$/, '');
    const duplicate = queue.items.find((item) => item.fingerprint === fingerprint && item.status === 'pending');
    const knownDuplicate = known.find((issue) => issue.fingerprint === fingerprint && issue.status === 'open');
    if (duplicate || knownDuplicate) continue;
    queue.items.push({
      id: `approval-${fingerprint}`,
      fingerprint,
      action: 'review-defect',
      title: task.title,
      owningWorkstream: task.owningWorkstream,
      status: 'pending',
      requiresFounderApproval: true,
      autoApproved: false,
      createdAt: new Date().toISOString(),
    });
  }
  queue.generatedAt = new Date().toISOString();
  return queue;
}

export function supersedePerErrorReviews(queue: ApprovalQueue): ApprovalQueue {
  for (const item of queue.items) {
    if (item.action === 'review-defect' && item.status === 'pending' && !item.rootCauseId) {
      item.status = 'superseded';
      item.resolutionStatus = 'superseded';
      item.decisionNote =
        'Superseded by root-cause grouping. Individual error evidence is retained on the grouped approval item.';
    }
  }
  queue.generatedAt = new Date().toISOString();
  return queue;
}

function mergeUnique(existing: string[] | undefined, incoming: string[]): string[] {
  return [...new Set([...(existing || []), ...incoming])];
}

function ownerFromModule(moduleName: string): string {
  if (moduleName === 'partinfo-finder') return 'mvp';
  if (moduleName === 'partintel-automation') return 'supplier';
  if (moduleName === 'partintel-qa') return 'devops';
  return 'founder';
}

function resolvedMatch(item: ApprovalItem, rootCauseId: string): boolean {
  return (
    item.action === 'review-defect' &&
    item.rootCauseId === rootCauseId &&
    (item.status === 'approved' || item.status === 'rejected' || item.resolutionStatus === 'resolved')
  );
}

function filesFromEvidence(values: string[] | undefined): string[] {
  return [...new Set((values || []).join(' ').match(/[\w./-]+\.(?:ts|tsx|js|jsx)/g) || [])];
}

export function supersedeRegroupedReviews(queue: ApprovalQueue, groups: RootCauseGroup[]): ApprovalQueue {
  const currentIds = new Set(groups.map((group) => group.rootCauseId));
  for (const item of queue.items) {
    if (item.action !== 'review-defect' || item.status !== 'pending' || !item.rootCauseId) continue;
    if (currentIds.has(item.rootCauseId)) continue;
    const itemFiles = filesFromEvidence([...(item.evidence || []), item.title]);
    const match = groups.find((group) => {
      if (!item.title.includes(`[${group.defectClass}]`)) return false;
      const groupFiles = group.files.length ? group.files : filesFromEvidence(group.evidence);
      return itemFiles.some((file) => groupFiles.includes(file));
    });
    if (!match) continue;
    item.status = 'superseded';
    item.resolutionStatus = 'superseded';
    item.decisionNote = `Superseded because the same underlying failure was regrouped as ${match.rootCauseId}.`;
    const current = queue.items.find(
      (entry) => entry.action === 'review-defect' && entry.rootCauseId === match.rootCauseId && entry.status === 'pending'
    );
    if (current) {
      current.evidence = mergeUnique(current.evidence, item.evidence || []);
      current.runIds = [...new Set([...(current.runIds || []), ...(item.runIds || [])])];
    }
  }
  queue.generatedAt = new Date().toISOString();
  return queue;
}

export function enqueueRootCauseReviews(queue: ApprovalQueue, groups: RootCauseGroup[]): ApprovalQueue {
  const now = new Date().toISOString();
  for (const group of groups) {
    const keys = evidenceKeysFor(group);
    const pending = queue.items.find(
      (item) => item.action === 'review-defect' && item.rootCauseId === group.rootCauseId && item.status === 'pending'
    );
    if (pending) {
      pending.occurrenceCount = (pending.occurrenceCount || 0) + group.occurrenceCount;
      pending.recurrenceCount = (pending.recurrenceCount || 1) + 1;
      pending.lastSeenAt = now;
      pending.title = `Review root cause [${group.defectClass}] ${group.dependency || group.module}: ${group.rootCause}`;
      pending.evidence = mergeUnique(pending.evidence, group.evidence).slice(0, 40);
      pending.evidenceKeys = mergeUnique(pending.evidenceKeys, keys);
      pending.fingerprints = mergeUnique(pending.fingerprints, group.fingerprints);
      pending.workflows = mergeUnique(pending.workflows, group.workflows);
      pending.jobs = mergeUnique(pending.jobs, group.jobs);
      pending.runIds = [...new Set([...(pending.runIds || []), ...group.runIds])];
      pending.resolutionStatus = 'open';
      continue;
    }

    const resolved = [...queue.items].reverse().find((item) => resolvedMatch(item, group.rootCauseId));
    if (resolved) {
      const previousKeys = new Set(resolved.evidenceKeys || resolved.fingerprints || []);
      const newEvidence = keys.filter((key) => !previousKeys.has(key));
      resolved.occurrenceCount = (resolved.occurrenceCount || 0) + group.occurrenceCount;
      resolved.recurrenceCount = (resolved.recurrenceCount || 1) + 1;
      resolved.lastSeenAt = now;
      if (newEvidence.length === 0) {
        resolved.resolutionStatus = 'resolved';
        continue;
      }
      queue.items.push({
        id: `approval-root-${group.rootCauseId}-${queue.items.length + 1}`,
        fingerprint: group.rootCauseId,
        rootCauseId: group.rootCauseId,
        action: 'review-defect',
        title: `Review root cause [${group.defectClass}] ${group.dependency || group.module}: ${group.rootCause}`,
        owningWorkstream: ownerFromModule(group.module),
        status: 'pending',
        requiresFounderApproval: true,
        autoApproved: false,
        createdAt: now,
        evidence: group.evidence,
        evidenceKeys: keys,
        fingerprints: group.fingerprints,
        occurrenceCount: group.occurrenceCount,
        recurrenceCount: (resolved.recurrenceCount || 1) + 1,
        lastSeenAt: now,
        resolutionStatus: 'open',
        workflows: group.workflows,
        jobs: group.jobs,
        runIds: group.runIds,
        reopenedAt: now,
        decisionNote: `Reopened because new evidence appeared: ${newEvidence.slice(0, 8).join(', ')}`,
      });
      continue;
    }

    queue.items.push({
      id: `approval-root-${group.rootCauseId}`,
      fingerprint: group.rootCauseId,
      rootCauseId: group.rootCauseId,
      action: 'review-defect',
      title: `Review root cause [${group.defectClass}] ${group.dependency || group.module}: ${group.rootCause}`,
      owningWorkstream: ownerFromModule(group.module),
      status: 'pending',
      requiresFounderApproval: true,
      autoApproved: false,
      createdAt: now,
      evidence: group.evidence,
      evidenceKeys: keys,
      fingerprints: group.fingerprints,
      occurrenceCount: group.occurrenceCount,
      recurrenceCount: 1,
      lastSeenAt: now,
      resolutionStatus: 'open',
      workflows: group.workflows,
      jobs: group.jobs,
      runIds: group.runIds,
    });
  }
  queue.generatedAt = now;
  return queue;
}

export function enqueueFounderGate(queue: ApprovalQueue, action: ApprovalAction, title: string): ApprovalQueue {
  if (!BLOCKED_AUTONOMOUS_ACTIONS.includes(action) && action !== 'review-defect') {
    throw new Error(`Unsupported approval action: ${action}`);
  }
  const existing = queue.items.find(
    (item) =>
      item.action === action &&
      item.title === title &&
      (item.status === 'pending' || item.status === 'approved' || item.status === 'rejected')
  );
  if (!existing) {
    queue.items.push({
      id: `approval-${action}-${queue.items.length + 1}`,
      action,
      title,
      status: 'pending',
      requiresFounderApproval: true,
      autoApproved: false,
      createdAt: new Date().toISOString(),
      resolutionStatus: 'open',
    });
  }
  queue.generatedAt = new Date().toISOString();
  return queue;
}

export function decideApproval(
  queue: ApprovalQueue,
  id: string,
  decision: 'approved' | 'rejected',
  founderApproval: boolean,
  note = ''
): ApprovalQueue {
  if (!founderApproval) {
    throw new Error('Approval decisions require explicit founder approval.');
  }
  const item = queue.items.find((entry) => entry.id === id);
  if (!item) {
    throw new Error(`Approval item not found: ${id}`);
  }
  item.status = decision;
  item.resolutionStatus = 'resolved';
  item.decidedAt = new Date().toISOString();
  item.decisionNote = note;
  item.autoApproved = false;
  queue.generatedAt = new Date().toISOString();
  return queue;
}

export function pendingApprovals(queue: ApprovalQueue): ApprovalItem[] {
  return queue.items.filter((item) => item.status === 'pending');
}

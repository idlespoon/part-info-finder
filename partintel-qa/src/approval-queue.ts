import type { DevelopmentTask, KnownIssue } from './types';

export type ApprovalAction =
  | 'review-defect'
  | 'code-change'
  | 'pull-request'
  | 'merge'
  | 'deploy'
  | 'n8n-import'
  | 'paid-ai'
  | 'cursor-cloud-agent';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface ApprovalItem {
  id: string;
  fingerprint?: string;
  action: ApprovalAction;
  title: string;
  owningWorkstream?: string;
  status: ApprovalStatus;
  requiresFounderApproval: true;
  autoApproved: false;
  createdAt: string;
  decidedAt?: string;
  decisionNote?: string;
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

export function enqueueFounderGate(queue: ApprovalQueue, action: ApprovalAction, title: string): ApprovalQueue {
  if (!BLOCKED_AUTONOMOUS_ACTIONS.includes(action) && action !== 'review-defect') {
    throw new Error(`Unsupported approval action: ${action}`);
  }
  const existing = queue.items.find((item) => item.action === action && item.title === title && item.status === 'pending');
  if (!existing) {
    queue.items.push({
      id: `approval-${action}-${queue.items.length + 1}`,
      action,
      title,
      status: 'pending',
      requiresFounderApproval: true,
      autoApproved: false,
      createdAt: new Date().toISOString(),
    });
  }
  queue.generatedAt = new Date().toISOString();
  return queue;
}

export function decideApproval(
  queue: ApprovalQueue,
  id: string,
  decision: Exclude<ApprovalStatus, 'pending'>,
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
  item.decidedAt = new Date().toISOString();
  item.decisionNote = note;
  item.autoApproved = false;
  queue.generatedAt = new Date().toISOString();
  return queue;
}

export function pendingApprovals(queue: ApprovalQueue): ApprovalItem[] {
  return queue.items.filter((item) => item.status === 'pending');
}

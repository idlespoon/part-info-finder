export interface AccountProfile {
  userId: string;
  displayName: string | null;
  company: string | null;
  trade: string | null;
  region: string | null;
  isPublic: boolean;
}

export type ConsentKind = 'cost_sharing';

export interface ConsentEvent {
  id: string;
  userId: string;
  kind: ConsentKind;
  granted: boolean;
  version: string;
  wording: string;
  source: 'sign_up' | 'account' | 'data_deletion';
  createdAt: string;
}

export interface SavedPart {
  id: string;
  userId: string;
  partId: string;
  createdAt: string;
}

export interface MaterialCost {
  id: string;
  userId: string;
  item: string;
  manufacturer: string | null;
  partNumber: string | null;
  manufacturerKey: string;
  partKey: string;
  unitPrice: number;
  unit: string;
  quantity: number;
  supplier: string | null;
  region: string | null;
  purchasedOn: string;
  shared: boolean;
  createdAt: string;
}

export const FEEDBACK_KINDS = ['idea', 'problem', 'part_match'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_VERDICTS = ['right', 'partly', 'wrong'] as const;
export type FeedbackVerdict = (typeof FEEDBACK_VERDICTS)[number];
export const FEEDBACK_STATUSES = ['new', 'reviewing', 'done', 'declined'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export interface FeedbackItem {
  id: string;
  userId: string | null;
  kind: FeedbackKind;
  verdict: FeedbackVerdict | null;
  comment: string;
  partId: string | null;
  mayPublish: boolean;
  mayContact: boolean;
  status: FeedbackStatus;
  reply: string | null;
  published: boolean;
  createdAt: string;
}

export interface PublishedFeedback {
  id: string;
  author: string;
  verdict: FeedbackVerdict | null;
  comment: string;
  partId: string | null;
  reply: string | null;
  createdAt: string;
}

export interface FormResult {
  ok: boolean;
  message: string;
}

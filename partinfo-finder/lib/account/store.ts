import { getDb } from '../db/client';
import { createDbAccountStore } from './db-store';
import { localAccountStore } from './local-store';
import type {
  AccountProfile,
  ConsentEvent,
  ConsentKind,
  FeedbackItem,
  MaterialCost,
  SavedPart,
} from './types';

export interface AccountActivity {
  searches: Array<{ id: string; label: string; createdAt: string }>;
  requests: Array<{ id: string; title: string; status: string; createdAt: string }>;
}

export interface AccountStore {
  getProfile(userId: string): Promise<AccountProfile | null>;
  saveProfile(profile: AccountProfile): Promise<void>;
  latestConsent(userId: string, kind: ConsentKind): Promise<ConsentEvent | null>;
  addConsent(event: ConsentEvent): Promise<void>;
  listConsents(userId: string): Promise<ConsentEvent[]>;
  listSavedParts(userId: string): Promise<SavedPart[]>;
  savePart(saved: SavedPart): Promise<void>;
  unsavePart(userId: string, partId: string): Promise<void>;
  listCosts(userId: string): Promise<MaterialCost[]>;
  addCost(cost: MaterialCost): Promise<void>;
  deleteCost(userId: string, id: string): Promise<void>;
  stopSharingCosts(userId: string): Promise<void>;
  sharedCosts(partKey: string, manufacturerKey: string): Promise<MaterialCost[]>;
  allSharedCosts(): Promise<MaterialCost[]>;
  addFeedback(item: FeedbackItem): Promise<void>;
  listFeedback(userId: string): Promise<FeedbackItem[]>;
  allFeedback(): Promise<FeedbackItem[]>;
  publishedFeedback(partId?: string): Promise<FeedbackItem[]>;
  /** Publishes only when the author allowed it. Returns false if the item is gone. */
  reviewFeedback(
    id: string,
    review: Pick<FeedbackItem, 'status' | 'reply' | 'published'>
  ): Promise<boolean>;
  deleteFeedback(userId: string, id: string): Promise<void>;
  listActivity(userId: string): Promise<AccountActivity>;
  /** Removes everything except consent records, which prove what was agreed and when. */
  deleteAccountData(userId: string): Promise<void>;
}

export function accountStore(): AccountStore {
  const db = getDb();
  return db ? createDbAccountStore(db) : localAccountStore;
}

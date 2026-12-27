import fs from 'fs';
import path from 'path';
import { privateStoreDir } from '../config';
import type { IdentifySession, RfqRecord } from '../types';
import type { AccountStore } from './store';
import type { AccountProfile, ConsentEvent, FeedbackItem, MaterialCost, SavedPart } from './types';

interface Shape {
  profiles: AccountProfile[];
  consents: ConsentEvent[];
  saved: SavedPart[];
  costs: MaterialCost[];
  feedback: FeedbackItem[];
}

function filePath(name: string): string {
  return path.join(path.resolve(process.cwd(), privateStoreDir()), name);
}

function read(): Shape {
  const file = filePath('accounts.json');
  if (!fs.existsSync(file)) return { profiles: [], consents: [], saved: [], costs: [], feedback: [] };
  return JSON.parse(fs.readFileSync(file, 'utf8')) as Shape;
}

function change(edit: (data: Shape) => void): void {
  const data = read();
  edit(data);
  fs.mkdirSync(path.dirname(filePath('accounts.json')), { recursive: true });
  fs.writeFileSync(filePath('accounts.json'), JSON.stringify(data, null, 2));
}

const newestFirst = <T extends { createdAt: string }>(rows: T[]): T[] =>
  [...rows].reverse().sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** Local demonstration only. Production always uses the database store. */
export const localAccountStore: AccountStore = {
  async getProfile(userId) {
    return read().profiles.find((row) => row.userId === userId) || null;
  },
  async saveProfile(profile) {
    change((data) => {
      data.profiles = [...data.profiles.filter((row) => row.userId !== profile.userId), profile];
    });
  },
  async latestConsent(userId, kind) {
    return newestFirst(read().consents.filter((row) => row.userId === userId && row.kind === kind))[0] || null;
  },
  async addConsent(event) {
    change((data) => data.consents.push(event));
  },
  async listConsents(userId) {
    return newestFirst(read().consents.filter((row) => row.userId === userId));
  },
  async listSavedParts(userId) {
    return newestFirst(read().saved.filter((row) => row.userId === userId));
  },
  async savePart(saved) {
    change((data) => {
      if (!data.saved.some((row) => row.userId === saved.userId && row.partId === saved.partId)) {
        data.saved.push(saved);
      }
    });
  },
  async unsavePart(userId, partId) {
    change((data) => {
      data.saved = data.saved.filter((row) => row.userId !== userId || row.partId !== partId);
    });
  },
  async listCosts(userId) {
    return newestFirst(read().costs.filter((row) => row.userId === userId)).sort((a, b) =>
      b.purchasedOn.localeCompare(a.purchasedOn)
    );
  },
  async addCost(cost) {
    change((data) => data.costs.push(cost));
  },
  async deleteCost(userId, id) {
    change((data) => {
      data.costs = data.costs.filter((row) => row.userId !== userId || row.id !== id);
    });
  },
  async stopSharingCosts(userId) {
    change((data) => {
      data.costs = data.costs.map((row) => (row.userId === userId ? { ...row, shared: false } : row));
    });
  },
  async sharedCosts(partKey, manufacturerKey) {
    return read().costs.filter(
      (row) => row.shared && row.partKey === partKey && row.manufacturerKey === manufacturerKey
    );
  },
  async allSharedCosts() {
    return newestFirst(read().costs.filter((row) => row.shared)).slice(0, 500);
  },
  async addFeedback(item) {
    change((data) => data.feedback.push(item));
  },
  async listFeedback(userId) {
    return newestFirst(read().feedback.filter((row) => row.userId === userId));
  },
  async allFeedback() {
    return newestFirst(read().feedback).slice(0, 500);
  },
  async publishedFeedback(partId) {
    return newestFirst(
      read().feedback.filter((row) => row.published && (!partId || row.partId === partId))
    ).slice(0, 50);
  },
  async reviewFeedback(id, review) {
    let found = false;
    change((data) => {
      data.feedback = data.feedback.map((row) => {
        if (row.id !== id) return row;
        found = true;
        return { ...row, ...review, published: review.published && row.mayPublish };
      });
    });
    return found;
  },
  async deleteFeedback(userId, id) {
    change((data) => {
      data.feedback = data.feedback.filter((row) => row.userId !== userId || row.id !== id);
    });
  },
  async listActivity(userId) {
    const file = filePath('store.json');
    if (!fs.existsSync(file)) return { searches: [], requests: [] };
    const main = JSON.parse(fs.readFileSync(file, 'utf8')) as {
      sessions: IdentifySession[];
      rfqs: RfqRecord[];
    };
    const mine = (row: { ownerKey: string; clerkUserId?: string | null }) =>
      row.clerkUserId === userId || `demo:${row.ownerKey}` === userId;
    return {
      searches: newestFirst(main.sessions.filter(mine))
        .slice(0, 20)
        .map((row) => ({
          id: row.id,
          label: row.input.partNumber || row.input.text || 'Photo or document',
          createdAt: row.createdAt,
        })),
      requests: newestFirst(main.rfqs.filter(mine))
        .slice(0, 20)
        .map((row) => ({ id: row.id, title: row.title, status: row.status, createdAt: row.createdAt })),
    };
  },
  async deleteAccountData(userId) {
    change((data) => {
      data.costs = data.costs.filter((row) => row.userId !== userId);
      data.saved = data.saved.filter((row) => row.userId !== userId);
      data.feedback = data.feedback.filter((row) => row.userId !== userId);
      data.profiles = data.profiles.filter((row) => row.userId !== userId);
    });
  },
};

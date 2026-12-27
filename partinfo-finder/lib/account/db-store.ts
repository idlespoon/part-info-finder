import { and, desc, eq } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import {
  accountProfiles,
  consentEvents,
  feedbackItems,
  materialCosts,
  savedParts,
} from '../db/account-schema';
import { identifySessions, rfqs } from '../db/schema';
import type { AccountStore } from './store';
import type { ConsentEvent, FeedbackItem, MaterialCost } from './types';

type FeedbackRow = typeof feedbackItems.$inferSelect;
type CostRow = typeof materialCosts.$inferSelect;

function toFeedback(row: FeedbackRow): FeedbackItem {
  return { ...row, createdAt: row.createdAt.toISOString() } as FeedbackItem;
}

function toCost(row: CostRow): MaterialCost {
  return {
    ...row,
    unitPrice: Number(row.unitPrice),
    quantity: Number(row.quantity),
    createdAt: row.createdAt.toISOString(),
  };
}

export function createDbAccountStore<T extends PgQueryResultHKT, S extends Record<string, unknown>>(
  db: PgDatabase<T, S>
): AccountStore {
  return {
    async getProfile(userId) {
      const [row] = await db.select().from(accountProfiles).where(eq(accountProfiles.userId, userId));
      if (!row) return null;
      const { displayName, company, trade, region, isPublic } = row;
      return { userId, displayName, company, trade, region, isPublic };
    },
    async saveProfile(profile) {
      await db
        .insert(accountProfiles)
        .values(profile)
        .onConflictDoUpdate({ target: accountProfiles.userId, set: { ...profile, updatedAt: new Date() } });
    },

    async latestConsent(userId, kind) {
      const [row] = await db
        .select()
        .from(consentEvents)
        .where(and(eq(consentEvents.userId, userId), eq(consentEvents.kind, kind)))
        .orderBy(desc(consentEvents.createdAt))
        .limit(1);
      return row ? ({ ...row, createdAt: row.createdAt.toISOString() } as ConsentEvent) : null;
    },
    async addConsent(event) {
      await db.insert(consentEvents).values({ ...event, createdAt: new Date(event.createdAt) });
    },
    async listConsents(userId) {
      const rows = await db
        .select()
        .from(consentEvents)
        .where(eq(consentEvents.userId, userId))
        .orderBy(desc(consentEvents.createdAt));
      return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }) as ConsentEvent);
    },

    async listSavedParts(userId) {
      const rows = await db
        .select()
        .from(savedParts)
        .where(eq(savedParts.userId, userId))
        .orderBy(desc(savedParts.createdAt));
      return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
    },
    async savePart(saved) {
      await db
        .insert(savedParts)
        .values({ ...saved, createdAt: new Date(saved.createdAt) })
        .onConflictDoNothing();
    },
    async unsavePart(userId, partId) {
      await db.delete(savedParts).where(and(eq(savedParts.userId, userId), eq(savedParts.partId, partId)));
    },

    async listCosts(userId) {
      const rows = await db
        .select()
        .from(materialCosts)
        .where(eq(materialCosts.userId, userId))
        .orderBy(desc(materialCosts.purchasedOn), desc(materialCosts.createdAt));
      return rows.map(toCost);
    },
    async addCost(cost) {
      await db.insert(materialCosts).values({
        ...cost,
        unitPrice: String(cost.unitPrice),
        quantity: String(cost.quantity),
        createdAt: new Date(cost.createdAt),
      });
    },
    async deleteCost(userId, id) {
      await db.delete(materialCosts).where(and(eq(materialCosts.userId, userId), eq(materialCosts.id, id)));
    },
    async stopSharingCosts(userId) {
      await db.update(materialCosts).set({ shared: false }).where(eq(materialCosts.userId, userId));
    },
    async sharedCosts(partKey, manufacturerKey) {
      const rows = await db
        .select()
        .from(materialCosts)
        .where(
          and(
            eq(materialCosts.shared, true),
            eq(materialCosts.partKey, partKey),
            eq(materialCosts.manufacturerKey, manufacturerKey)
          )
        );
      return rows.map(toCost);
    },
    async allSharedCosts() {
      const rows = await db
        .select()
        .from(materialCosts)
        .where(eq(materialCosts.shared, true))
        .orderBy(desc(materialCosts.createdAt))
        .limit(500);
      return rows.map(toCost);
    },

    async addFeedback(item) {
      await db.insert(feedbackItems).values({ ...item, createdAt: new Date(item.createdAt) });
    },
    async listFeedback(userId) {
      const rows = await db
        .select()
        .from(feedbackItems)
        .where(eq(feedbackItems.userId, userId))
        .orderBy(desc(feedbackItems.createdAt));
      return rows.map(toFeedback);
    },
    async allFeedback() {
      const rows = await db.select().from(feedbackItems).orderBy(desc(feedbackItems.createdAt)).limit(500);
      return rows.map(toFeedback);
    },
    async publishedFeedback(partId) {
      const published = eq(feedbackItems.published, true);
      const rows = await db
        .select()
        .from(feedbackItems)
        .where(partId ? and(published, eq(feedbackItems.partId, partId)) : published)
        .orderBy(desc(feedbackItems.createdAt))
        .limit(50);
      return rows.map(toFeedback);
    },
    async reviewFeedback(id, review) {
      const [row] = await db.select().from(feedbackItems).where(eq(feedbackItems.id, id));
      if (!row) return false;
      await db
        .update(feedbackItems)
        .set({ ...review, published: review.published && row.mayPublish })
        .where(eq(feedbackItems.id, id));
      return true;
    },
    async deleteFeedback(userId, id) {
      await db.delete(feedbackItems).where(and(eq(feedbackItems.userId, userId), eq(feedbackItems.id, id)));
    },

    async listActivity(userId) {
      const [sessions, requests] = await Promise.all([
        db
          .select({ id: identifySessions.id, input: identifySessions.input, createdAt: identifySessions.createdAt })
          .from(identifySessions)
          .where(eq(identifySessions.clerkUserId, userId))
          .orderBy(desc(identifySessions.createdAt))
          .limit(20),
        db
          .select({ id: rfqs.id, title: rfqs.title, status: rfqs.status, createdAt: rfqs.createdAt })
          .from(rfqs)
          .where(eq(rfqs.clerkUserId, userId))
          .orderBy(desc(rfqs.createdAt))
          .limit(20),
      ]);
      return {
        searches: sessions.map((row) => {
          const input = row.input as { partNumber?: string; text?: string };
          return {
            id: row.id,
            label: input.partNumber || input.text || 'Photo or document',
            createdAt: row.createdAt.toISOString(),
          };
        }),
        requests: requests.map((row) => ({
          id: row.id,
          title: row.title || 'Quote request',
          status: row.status,
          createdAt: row.createdAt.toISOString(),
        })),
      };
    },

    async deleteAccountData(userId) {
      await db.delete(materialCosts).where(eq(materialCosts.userId, userId));
      await db.delete(savedParts).where(eq(savedParts.userId, userId));
      await db.delete(feedbackItems).where(eq(feedbackItems.userId, userId));
      await db.delete(accountProfiles).where(eq(accountProfiles.userId, userId));
    },
  };
}

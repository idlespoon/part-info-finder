import { randomUUID } from 'crypto';
import { COST_SHARING_CONSENT } from './consent';
import { manufacturerKey, partKey, summarizePrices, type PriceSummary } from './prices';
import { accountStore, type AccountStore } from './store';
import type { ConsentEvent, FeedbackItem, PublishedFeedback } from './types';

export async function hasCostConsent(userId: string, store: AccountStore = accountStore()): Promise<boolean> {
  return Boolean((await store.latestConsent(userId, 'cost_sharing'))?.granted);
}

/** Records a change of choice. Turning sharing off also withdraws every cost already shared. */
export async function setCostConsent(
  userId: string,
  granted: boolean,
  source: ConsentEvent['source'],
  store: AccountStore = accountStore()
): Promise<void> {
  if (!granted) await store.stopSharingCosts(userId);
  const latest = await store.latestConsent(userId, 'cost_sharing');
  const unchanged = granted
    ? latest?.granted && latest.version === COST_SHARING_CONSENT.version
    : !latest?.granted;
  if (unchanged) return;
  await store.addConsent({
    id: randomUUID(),
    userId,
    kind: COST_SHARING_CONSENT.kind,
    granted,
    version: COST_SHARING_CONSENT.version,
    wording: COST_SHARING_CONSENT.wording,
    source,
    createdAt: new Date().toISOString(),
  });
}

export async function typicalPrice(
  part: { partNumber: string; manufacturer: string },
  store: AccountStore = accountStore()
): Promise<PriceSummary | null> {
  return summarizePrices(
    await store.sharedCosts(partKey(part.partNumber), manufacturerKey(part.manufacturer))
  );
}

/** Names a member only if they made their profile public. */
export async function publicFeedback(
  partId?: string,
  store: AccountStore = accountStore()
): Promise<PublishedFeedback[]> {
  const items = await store.publishedFeedback(partId);
  const userIds = [...new Set(items.flatMap((item) => (item.userId ? [item.userId] : [])))];
  const profiles = new Map(
    await Promise.all(userIds.map(async (id) => [id, await store.getProfile(id)] as const))
  );
  return items.map((item: FeedbackItem) => {
    const profile = item.userId ? profiles.get(item.userId) : null;
    const author =
      profile?.isPublic && profile.displayName
        ? [profile.displayName, profile.trade].filter(Boolean).join(', ')
        : item.userId
          ? 'Site member'
          : 'Site visitor';
    return {
      id: item.id,
      author,
      verdict: item.verdict,
      comment: item.comment,
      partId: item.partId,
      reply: item.reply,
      createdAt: item.createdAt,
    };
  });
}

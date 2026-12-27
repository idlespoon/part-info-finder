import { mkdtempSync, readdirSync, readFileSync } from 'fs';
import { randomUUID } from 'crypto';
import os from 'os';
import path from 'path';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { drizzle } from 'drizzle-orm/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { COST_SHARING_CONSENT } from '../lib/account/consent';
import { createDbAccountStore } from '../lib/account/db-store';
import { parseCost, parseFeedback, parseProfile, safeNextPath } from '../lib/account/forms';
import { localAccountStore } from '../lib/account/local-store';
import { monthsBefore, summarizePrices } from '../lib/account/prices';
import { publicFeedback, setCostConsent, typicalPrice } from '../lib/account/service';
import type { AccountStore } from '../lib/account/store';
import type { FeedbackItem, MaterialCost } from '../lib/account/types';
import { identifySessions, rfqs } from '../lib/db/schema';

const NOW = new Date('2026-12-27T12:00:00Z');

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.set(key, value));
  return data;
}

function cost(userId: string, unitPrice: number, extra: Partial<MaterialCost> = {}): MaterialCost {
  return {
    id: randomUUID(),
    userId,
    item: 'Bearing',
    manufacturer: 'SKF',
    partNumber: '6205-2RS',
    manufacturerKey: 'skf',
    partKey: '62052RS',
    unitPrice,
    unit: 'each',
    quantity: 1,
    supplier: null,
    region: null,
    purchasedOn: monthsBefore(new Date(), 6),
    shared: true,
    createdAt: new Date().toISOString(),
    ...extra,
  };
}

function feedback(extra: Partial<FeedbackItem> = {}): FeedbackItem {
  return {
    id: randomUUID(),
    userId: 'ann',
    kind: 'idea',
    verdict: null,
    comment: 'Add conduit fittings',
    partId: null,
    mayPublish: true,
    mayContact: false,
    status: 'new',
    reply: null,
    published: false,
    createdAt: new Date().toISOString(),
    ...extra,
  };
}

describe('typical prices', () => {
  const prices = (values: number[], extra: Partial<MaterialCost> = {}) =>
    values.map((value, index) => cost(`user-${index}`, value, { purchasedOn: '2026-06-01', ...extra }));

  it('shows nothing until five different members have shared', () => {
    expect(summarizePrices(prices([10, 11, 12, 13]), NOW)).toBeNull();
    const oneBusyMember = Array.from({ length: 9 }, () => cost('same', 10, { purchasedOn: '2026-06-01' }));
    expect(summarizePrices(oneBusyMember, NOW)).toBeNull();
    expect(summarizePrices(prices([10, 11, 12.34, 13, 90]), NOW)).toEqual({
      typicalPrice: 12,
      unit: 'each',
      contributors: 5,
    });
  });

  it('ignores private, recent, very old, and differently measured prices', () => {
    const four = prices([10, 11, 12, 13]);
    const fifth = (extra: Partial<MaterialCost>) => cost('fifth', 12, { purchasedOn: '2026-06-01', ...extra });
    expect(summarizePrices([...four, fifth({})], NOW)).not.toBeNull();
    expect(summarizePrices([...four, fifth({ shared: false })], NOW)).toBeNull();
    expect(summarizePrices([...four, fifth({ purchasedOn: '2026-09-27' })], NOW)).toBeNull();
    expect(summarizePrices([...four, fifth({ purchasedOn: '2024-12-26' })], NOW)).toBeNull();
    expect(summarizePrices([...four, fifth({ unit: 'box' })], NOW)).toBeNull();
  });

  it('counts months back without spilling past the end of a short month', () => {
    expect(monthsBefore(new Date('2026-05-31T00:00:00Z'), 3)).toBe('2026-02-28');
    expect(monthsBefore(new Date('2026-02-10T00:00:00Z'), 3)).toBe('2025-11-10');
  });
});

describe('form checks', () => {
  const valid = {
    item: 'Drywall',
    unit: 'sheet',
    unitPrice: '$1,014.25',
    quantity: '10',
    purchasedOn: '2026-06-01',
    shared: 'on',
  };

  it('shares a cost only when the member has consented and ticked the box', () => {
    expect(parseCost(form(valid), true, NOW)).toMatchObject({ unitPrice: 1014.25, shared: true });
    expect(parseCost(form(valid), false, NOW).shared).toBe(false);
    expect(parseCost(form({ ...valid, shared: '' }), true, NOW).shared).toBe(false);
  });

  it('rejects bad prices, dates, and units', () => {
    for (const bad of [
      { unitPrice: '0' },
      { unitPrice: '-4' },
      { unitPrice: 'free' },
      { unitPrice: '0.00001' },
      { purchasedOn: '2026-02-30' },
      { purchasedOn: '2027-01-15' },
      { unit: 'bucket' },
      { item: ' ' },
    ]) {
      expect(() => parseCost(form({ ...valid, ...bad }), true, NOW)).toThrow();
    }
  });

  it('checks feedback and never lets a visitor ask for contact', () => {
    const exists = (id: string) => id === 'part-1';
    expect(() => parseFeedback(form({ kind: 'idea' }), true, exists)).toThrow();
    expect(() => parseFeedback(form({ kind: 'part_match', partId: 'part-1' }), true, exists)).toThrow();
    expect(() => parseFeedback(form({ kind: 'idea', comment: 'x', partId: 'nope' }), true, exists)).toThrow();
    const input = form({ kind: 'part_match', verdict: 'wrong', partId: 'part-1', mayContact: 'on', mayPublish: 'on' });
    expect(parseFeedback(input, false, exists)).toMatchObject({ mayContact: false, mayPublish: false });
    expect(() => parseProfile(form({ isPublic: 'on' }), 'ann')).toThrow();
  });

  it('returns new members only to pages on this site', () => {
    expect(safeNextPath('https://partdata3d.com/rfq/new?resume=1')).toBe('/rfq/new?resume=1');
    for (const bad of [null, '', '//evil.example', 'https://x//evil.example', '/\\evil.example', 'javascript:alert(1)', '/welcome', '/']) {
      expect(safeNextPath(bad)).toBe('/account');
    }
  });
});

const migrationDir = path.resolve(__dirname, '../drizzle');
let pg: PGlite;

beforeAll(async () => {
  pg = new PGlite({ extensions: { pg_trgm, pgcrypto } });
  for (const file of readdirSync(migrationDir).filter((name) => name.endsWith('.sql')).sort()) {
    await pg.exec(readFileSync(path.join(migrationDir, file), 'utf8'));
  }
}, 60_000);

beforeEach(async () => {
  process.env.PARTINTEL_PRIVATE_STORE_DIR = mkdtempSync(path.join(os.tmpdir(), 'partintel-accounts-'));
  await pg.exec('TRUNCATE account_profiles, consent_events, saved_parts, material_costs, feedback_items');
});

describe.each([
  ['Postgres', () => createDbAccountStore(drizzle(pg))],
  ['local demo', () => localAccountStore],
])('account storage: %s', (_name, open: () => AccountStore) => {
  it('records consent wording, and withdrawing it stops shared costs being used', async () => {
    const store = open();
    const users = ['ann', 'bo', 'cy', 'di', 'ed'];
    for (const user of users) {
      await setCostConsent(user, true, 'sign_up', store);
      await store.addCost(cost(user, 12.3456));
    }
    const part = { partNumber: '6205 2rs', manufacturer: 'SKF' };
    expect(await typicalPrice(part, store)).toMatchObject({ typicalPrice: 12, contributors: 5 });
    expect((await store.listCosts('ann'))[0]).toMatchObject({ unitPrice: 12.3456, quantity: 1 });

    await setCostConsent('ann', false, 'account', store);
    expect(await typicalPrice(part, store)).toBeNull();
    expect((await store.listCosts('ann'))[0].shared).toBe(false);

    const history = await store.listConsents('ann');
    expect(history.map((event) => event.granted).sort()).toEqual([false, true]);
    expect(history[0].wording).toBe(COST_SHARING_CONSENT.wording);
  });

  it('does not log a choice that did not change', async () => {
    const store = open();
    await setCostConsent('ann', false, 'sign_up', store);
    await setCostConsent('ann', true, 'account', store);
    await setCostConsent('ann', true, 'account', store);
    expect(await store.listConsents('ann')).toHaveLength(1);
  });

  it('publishes feedback only with permission, and names only public members', async () => {
    const store = open();
    const allowed = feedback();
    const refused = feedback({ mayPublish: false });
    await store.addFeedback(allowed);
    await store.addFeedback(refused);
    const review = { status: 'done' as const, reply: 'Added.', published: true };
    expect(await store.reviewFeedback(allowed.id, review)).toBe(true);
    expect(await store.reviewFeedback(refused.id, review)).toBe(true);
    expect(await store.reviewFeedback(randomUUID(), review)).toBe(false);

    const shown = await publicFeedback(undefined, store);
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatchObject({ id: allowed.id, author: 'Site member', reply: 'Added.' });
    expect(shown[0]).not.toHaveProperty('userId');

    const profile = { userId: 'ann', displayName: 'Ann', company: 'Secret Co', trade: 'Electrician', region: null };
    await store.saveProfile({ ...profile, isPublic: true });
    expect((await publicFeedback(undefined, store))[0].author).toBe('Ann, Electrician');
    expect(await publicFeedback('part-1', store)).toHaveLength(0);
  });

  it("never touches another member's records, and deletes everything but consent", async () => {
    const store = open();
    const mine = cost('ann', 5);
    const note = feedback();
    await store.addCost(mine);
    await store.addFeedback(note);
    const saved = { userId: 'ann', partId: 'part-1', createdAt: new Date().toISOString() };
    await store.savePart({ ...saved, id: randomUUID() });
    await store.savePart({ ...saved, id: randomUUID() });
    expect(await store.listSavedParts('ann')).toHaveLength(1);

    await store.deleteCost('bo', mine.id);
    await store.deleteFeedback('bo', note.id);
    await store.unsavePart('bo', 'part-1');
    await store.deleteAccountData('bo');
    expect(await store.listCosts('ann')).toHaveLength(1);
    expect(await store.listFeedback('ann')).toHaveLength(1);
    expect(await store.listSavedParts('ann')).toHaveLength(1);

    await setCostConsent('ann', true, 'account', store);
    await store.deleteAccountData('ann');
    expect(await store.listCosts('ann')).toHaveLength(0);
    expect(await store.listFeedback('ann')).toHaveLength(0);
    expect(await store.listSavedParts('ann')).toHaveLength(0);
    expect(await store.listConsents('ann')).toHaveLength(1);
  });
});

it('lists only the signed-in member’s searches and quote requests', async () => {
  const db = drizzle(pg);
  for (const user of ['ann', 'bo']) {
    await db.insert(identifySessions).values({
      ownerKey: 'shared-browser',
      clerkUserId: user,
      status: 'matched',
      input: { partNumber: `PN-${user}` },
    });
    await db.insert(rfqs).values({ ownerKey: 'shared-browser', clerkUserId: user, title: `Quote ${user}` });
  }
  const activity = await createDbAccountStore(db).listActivity('ann');
  expect(activity.searches.map((row) => row.label)).toEqual(['PN-ann']);
  expect(activity.requests.map((row) => row.title)).toEqual(['Quote ann']);
});

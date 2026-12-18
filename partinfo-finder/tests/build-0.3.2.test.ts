import { mkdtempSync } from 'fs';
import os from 'os';
import path from 'path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  canAccessAdmin,
  canAccessOwnedRecord,
  canAccessStoredFile,
  supplierRoleRestricted,
} from '../lib/auth/access';
import { checkRfqLimit, resetIdentifyLimits } from '../lib/cost/limits';
import { inspectPreviewReadiness } from '../lib/env/readiness';
import { continueIdentification, runIdentification } from '../lib/identify/pipeline';
import {
  canAccessFile,
  getRfq,
  getSession,
  getStoredFile,
  persistenceMode,
  saveReferral,
  saveRfq,
  saveSupplierApplication,
  saveUploadedFile,
} from '../lib/store/persist';
import { resetLocalStoreForTests } from '../lib/store/local-store';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);

beforeEach(() => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'partintel-032-'));
  resetLocalStoreForTests(dir);
  resetIdentifyLimits();
  delete process.env.DATABASE_URL;
  process.env.PARTINTEL_AI_MODE = 'demo';
  process.env.PARTINTEL_PAID_AI_AUTHORIZED = 'false';
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = '';
  process.env.CLERK_SECRET_KEY = '';
});

describe('preview persistence and ownership', () => {
  it('uses local persistence when Neon is not configured', () => {
    expect(persistenceMode()).toBe('local');
  });

  it('persists identification sessions and clarification updates', async () => {
    const session = await runIdentification('owner-a', { partNumber: '6205-2RS', text: 'SKF bearing' });
    const stored = await getSession(session.id);
    expect(stored?.matches[0]?.part.partNumber).toBe('6205-2RS');
    const next = await continueIdentification('owner-a', session.id, [
      {
        questionId: 'q-equipment',
        field: 'equipment_application',
        value: 'conveyor',
        unknown: false,
      },
    ]);
    expect((await getSession(session.id))?.answers).toHaveLength(next.answers.length);
  });

  it('enforces RFQ ownership and referral persistence', async () => {
    const rfq = await saveRfq({
      id: '11111111-1111-4111-8111-111111111111',
      ownerKey: 'owner-a',
      clerkUserId: 'user-a',
      status: 'submitted',
      title: 'Need quote',
      notes: '',
      contactEmail: 'buyer@example.invalid',
      quantity: 1,
      partId: 'part-6205-2rs',
      offeringId: null,
      sessionId: null,
      evidenceFileIds: [],
      isDemo: true,
      createdAt: new Date().toISOString(),
    });
    expect((await getRfq(rfq.id))?.ownerKey).toBe('owner-a');
    expect(canAccessOwnedRecord(rfq, 'owner-b', 'user-b')).toBe(false);
    expect(canAccessOwnedRecord(rfq, 'owner-a', null)).toBe(true);
    expect(canAccessOwnedRecord(rfq, null, 'user-a')).toBe(true);

    const referral = await saveReferral({
      id: '22222222-2222-4222-8222-222222222222',
      ownerKey: 'owner-a',
      offeringId: 'off-6205-cleveland',
      supplierId: 'sup-cleveland-bearing',
      destination: 'https://example.invalid/demo-cleveland-bearing',
      createdAt: new Date().toISOString(),
    });
    expect(referral.offeringId).toBe('off-6205-cleveland');
  });

  it('keeps uploaded files private to the owner key', async () => {
    const file = await saveUploadedFile({
      sessionId: 'unassigned',
      ownerKey: 'owner-a',
      originalName: 'part.jpg',
      mimeType: 'image/jpeg',
      kind: 'image',
      bytes: JPEG,
    });
    const stored = await getStoredFile(file.id);
    expect(stored).toBeTruthy();
    expect(canAccessFile(stored!, 'owner-a')).toBe(true);
    expect(canAccessFile(stored!, 'owner-b')).toBe(false);
    expect(canAccessStoredFile({ ownerKey: 'owner-a', clerkUserId: 'user-a' }, 'owner-b', 'user-a')).toBe(
      true
    );
  });

  it('records supplier applications without creating live listings', async () => {
    const application = await saveSupplierApplication({
      id: '33333333-3333-4333-8333-333333333333',
      ownerKey: 'owner-a',
      clerkUserId: null,
      companyName: 'Demo Applicant LLC',
      contactEmail: 'supplier@example.invalid',
      notes: 'Requesting review',
      status: 'submitted',
      createdAt: new Date().toISOString(),
    });
    expect(application.status).toBe('submitted');
  });
});

describe('auth, limits, and preview configuration', () => {
  it('restricts admin and supplier roles', () => {
    process.env.PARTINTEL_ADMIN_USER_IDS = 'admin-1';
    expect(canAccessAdmin(null, 'admin')).toBe(false);
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = 'pk_test_example';
    process.env.CLERK_SECRET_KEY = 'sk_test_example';
    expect(canAccessAdmin('admin-1', 'buyer')).toBe(true);
    expect(canAccessAdmin('buyer-1', 'buyer')).toBe(false);
    expect(supplierRoleRestricted('supplier')).toBe(true);
    expect(supplierRoleRestricted('buyer')).toBe(false);
  });

  it('rate-limits RFQ submissions', () => {
    resetIdentifyLimits();
    let lastOk = true;
    for (let i = 0; i < 11; i += 1) {
      lastOk = checkRfqLimit('owner-rfq').ok;
    }
    expect(lastOk).toBe(false);
  });

  it('reports missing preview credentials without exposing values', () => {
    const readiness = inspectPreviewReadiness({});
    expect(readiness.databaseConfigured).toBe(false);
    expect(readiness.clerkConfigured).toBe(false);
    expect(readiness.paidAiAuthorized).toBe(false);
    expect(readiness.missing).toEqual([
      'DATABASE_URL',
      'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY',
      'CLERK_SECRET_KEY',
    ]);
  });
});

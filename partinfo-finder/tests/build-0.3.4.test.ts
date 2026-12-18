import { readFileSync } from 'fs';
import { mkdtempSync } from 'fs';
import os from 'os';
import path from 'path';
import { beforeEach, describe, expect, it } from 'vitest';
import { canAccessAdmin, canAccessOwnedRecord, supplierRoleRestricted } from '../lib/auth/access';
import { signInRedirectUrl, SIGN_IN_PATH, SIGN_UP_PATH } from '../lib/auth/redirect';
import { clerkConfigured } from '../lib/config';
import { USER_ERRORS } from '../lib/errors/user-facing';
import { continueIdentification, runIdentification } from '../lib/identify/pipeline';
import { getRfq, getSession, saveRfq } from '../lib/store/persist';
import { resetIdentifyLimits } from '../lib/cost/limits';
import { resetLocalStoreForTests } from '../lib/store/local-store';

const root = path.resolve(__dirname, '..');

beforeEach(() => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'partintel-034-'));
  resetLocalStoreForTests(dir);
  resetIdentifyLimits();
  delete process.env.DATABASE_URL;
  process.env.PARTINTEL_AI_MODE = 'demo';
  process.env.PARTINTEL_PAID_AI_AUTHORIZED = 'false';
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = '';
  process.env.CLERK_SECRET_KEY = '';
});

describe('Clerk Core 3 integration and redirects', () => {
  it('keeps the Core 3 SDK, sign-in route, and sign-up route', () => {
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as {
      version: string;
      dependencies: { '@clerk/nextjs': string };
    };
    const signIn = readFileSync(path.join(root, 'app/sign-in/[[...sign-in]]/page.tsx'), 'utf8');
    const signUp = readFileSync(path.join(root, 'app/sign-up/[[...sign-up]]/page.tsx'), 'utf8');
    const session = readFileSync(path.join(root, 'lib/auth/session.ts'), 'utf8');
    expect(pkg.version).toBe('0.3.4');
    expect(pkg.dependencies['@clerk/nextjs']).toMatch(/\^?7\./);
    expect(signIn).toContain('SignIn');
    expect(signUp).toContain('SignUp');
    expect(session).toContain('isAuthenticated');
    expect(SIGN_IN_PATH).toBe('/sign-in');
    expect(SIGN_UP_PATH).toBe('/sign-up');
  });

  it('sends unsigned RFQ buyers to sign-in and preserves the return path', () => {
    const composer = readFileSync(path.join(root, 'components/RfqComposer.tsx'), 'utf8');
    expect(composer).toContain('signInRedirectUrl');
    expect(signInRedirectUrl()).toBe('/sign-in?redirect_url=%2Frfq%2Fnew%3Fresume%3D1');
    expect(clerkConfigured()).toBe(false);
  });

  it('exposes Clerk sign-out through the signed-in header control', () => {
    const header = readFileSync(path.join(root, 'components/SiteHeader.tsx'), 'utf8');
    expect(header).toContain('UserButton');
    expect(header).toContain('Show when="signed-in"');
  });
});

describe('RFQ ownership, cross-user denial, and administrator authorization', () => {
  it('persists an RFQ for the owning buyer and denies a second buyer', async () => {
    const rfq = await saveRfq({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      ownerKey: 'owner-a',
      clerkUserId: 'user-a',
      status: 'submitted',
      title: 'Need quote',
      notes: '',
      contactEmail: 'buyer-a@example.invalid',
      quantity: 1,
      partId: 'part-6205-2rs',
      offeringId: null,
      sessionId: null,
      evidenceFileIds: [],
      isDemo: true,
      createdAt: new Date().toISOString(),
    });
    expect((await getRfq(rfq.id))?.clerkUserId).toBe('user-a');
    expect(canAccessOwnedRecord(rfq, 'owner-a', 'user-a')).toBe(true);
    expect(canAccessOwnedRecord(rfq, 'owner-b', 'user-b')).toBe(false);
    expect(canAccessOwnedRecord(rfq, null, 'user-b')).toBe(false);
  });

  it('denies unsigned and non-admin access while allowing a configured administrator', () => {
    process.env.PARTINTEL_ADMIN_USER_IDS = 'admin-1';
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = 'placeholder';
    process.env.CLERK_SECRET_KEY = 'placeholder';
    expect(canAccessAdmin(null, 'buyer')).toBe(false);
    expect(canAccessAdmin('buyer-1', 'buyer')).toBe(false);
    expect(canAccessAdmin('admin-1', 'buyer')).toBe(true);
    expect(supplierRoleRestricted('supplier')).toBe(true);
  });

  it('keeps protected admin and RFQ routes gated in source', () => {
    const rfqRoute = readFileSync(path.join(root, 'app/api/rfq/route.ts'), 'utf8');
    const rfqGet = readFileSync(path.join(root, 'app/api/rfq/[id]/route.ts'), 'utf8');
    const adminApi = readFileSync(path.join(root, 'app/api/admin/rfqs/route.ts'), 'utf8');
    const adminPage = readFileSync(path.join(root, 'app/admin/page.tsx'), 'utf8');
    expect(rfqRoute).toContain('USER_ERRORS.authRequired');
    expect(rfqGet).toContain('canAccessOwnedRecord');
    expect(adminApi).toContain('canAccessAdmin');
    expect(adminPage).toContain('Administrator access required.');
  });
});

describe('session persistence and user-facing errors', () => {
  it('reads back a saved identification session after clarification', async () => {
    const session = await runIdentification('owner-a', { partNumber: '6205-2RS', text: 'SKF bearing' });
    await continueIdentification('owner-a', session.id, [
      {
        questionId: 'q-equipment',
        field: 'equipment_application',
        value: 'conveyor',
        unknown: false,
      },
    ]);
    const stored = await getSession(session.id);
    expect(stored?.id).toBe(session.id);
    expect(stored?.answers.length).toBeGreaterThan(0);
    expect(await getSession(session.id)).toBeTruthy();
  });

  it('uses buyer-safe messages for authentication, identification, and RFQ failures', () => {
    expect(USER_ERRORS.authRequired).toBe('Please sign in to submit your request.');
    expect(USER_ERRORS.identificationFailed).toBe(
      "We couldn't complete the identification. Your information has been preserved."
    );
    expect(USER_ERRORS.rfqSubmitFailed).toBe("Your request wasn't submitted. Please try again.");

    const identifyRoute = readFileSync(path.join(root, 'app/api/identify/route.ts'), 'utf8');
    const rfqRoute = readFileSync(path.join(root, 'app/api/rfq/route.ts'), 'utf8');
    const composer = readFileSync(path.join(root, 'components/RfqComposer.tsx'), 'utf8');
    expect(identifyRoute).toContain('USER_ERRORS.identificationFailed');
    expect(identifyRoute).toContain('logServerError');
    expect(rfqRoute).toContain('USER_ERRORS.rfqSubmitFailed');
    expect(composer).toContain('USER_ERRORS.rfqSubmitFailed');
    expect(identifyRoute).not.toContain('error: message');
  });
});

import { readFileSync } from 'fs';
import { mkdtempSync } from 'fs';
import os from 'os';
import path from 'path';
import { beforeEach, describe, expect, it } from 'vitest';
import { interpretDemo } from '../lib/ai/demo-interpreter';
import { canAccessAdmin, canAccessOwnedRecord, supplierRoleRestricted } from '../lib/auth/access';
import { clerkConfigured } from '../lib/config';
import { browseCatalog, getPart, getSupplier, listOfferingsForPart } from '../lib/catalog/repository';
import { nextClarificationQuestions } from '../lib/clarify/engine';
import { presentBuyerComparison } from '../lib/compare/presentation';
import { scoreOffering } from '../lib/compare/score';
import { formatSpecification, readableFieldLabel } from '../lib/format/labels';
import { continueIdentification, runIdentification } from '../lib/identify/pipeline';
import { fieldsForModes } from '../lib/identify/workspace';
import { createRfqDraft, parseRfqDraft, serializeRfqDraft } from '../lib/rfq/draft';
import { getSession } from '../lib/store/persist';
import { resetIdentifyLimits } from '../lib/cost/limits';
import { resetLocalStoreForTests } from '../lib/store/local-store';
import { DEMO_OFFERINGS, DEMO_PARTS } from '../lib/catalog/demo-catalog';

const root = path.resolve(__dirname, '..');

beforeEach(() => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'partintel-033-'));
  resetLocalStoreForTests(dir);
  resetIdentifyLimits();
  delete process.env.DATABASE_URL;
  process.env.PARTINTEL_AI_MODE = 'demo';
  process.env.PARTINTEL_PAID_AI_AUTHORIZED = 'false';
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = '';
  process.env.CLERK_SECRET_KEY = '';
});

describe('Clerk authentication repair', () => {
  it('uses the current Clerk Next.js SDK and Core 3 controls', () => {
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as {
      dependencies: { '@clerk/nextjs': string };
    };
    const header = readFileSync(path.join(root, 'components/SiteHeader.tsx'), 'utf8');
    const layout = readFileSync(path.join(root, 'app/layout.tsx'), 'utf8');
    expect(pkg.dependencies['@clerk/nextjs']).toMatch(/\^?7\./);
    expect(header).toContain('Show');
    expect(header).not.toContain('SignedIn');
    expect(layout).toContain('<ClerkProvider>');
    expect(layout.indexOf('<body>')).toBeLessThan(layout.indexOf('<ClerkProvider>'));
  });

  it('keeps Clerk configuration explicit and rejects incomplete keys', () => {
    expect(clerkConfigured()).toBe(false);
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = 'placeholder';
    expect(clerkConfigured()).toBe(false);
    process.env.CLERK_SECRET_KEY = 'placeholder';
    expect(clerkConfigured()).toBe(true);
  });
});

describe('session persistence, RFQ ownership, and admin authorization', () => {
  it('persists an identification session for later read-back', async () => {
    const session = await runIdentification('owner-a', { partNumber: '6205-2RS', text: 'SKF bearing' });
    expect((await getSession(session.id))?.id).toBe(session.id);
    expect((await getSession(session.id))?.ownerKey).toBe('owner-a');
  });

  it('enforces RFQ ownership across owner keys and Clerk users', () => {
    const rfq = { ownerKey: 'owner-a', clerkUserId: 'user-a' };
    expect(canAccessOwnedRecord(rfq, 'owner-a', null)).toBe(true);
    expect(canAccessOwnedRecord(rfq, 'owner-b', 'user-a')).toBe(true);
    expect(canAccessOwnedRecord(rfq, 'owner-b', 'user-b')).toBe(false);
  });

  it('protects admin access and supplier restrictions', () => {
    process.env.PARTINTEL_ADMIN_USER_IDS = 'admin-1';
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = 'placeholder';
    process.env.CLERK_SECRET_KEY = 'placeholder';
    expect(canAccessAdmin(null, 'admin')).toBe(false);
    expect(canAccessAdmin('admin-1', 'buyer')).toBe(true);
    expect(canAccessAdmin('buyer-1', 'buyer')).toBe(false);
    expect(supplierRoleRestricted('supplier')).toBe(true);
  });

  it('keeps unsigned RFQ submission blocked in the API source', () => {
    const source = readFileSync(path.join(root, 'app/api/rfq/route.ts'), 'utf8');
    expect(source).toContain('Sign in to submit an RFQ.');
    expect(source).toContain('status: 401');
  });
});

describe('identification UX, clarification, and drafts', () => {
  it('reveals identification fields only for the selected input types', () => {
    expect(fieldsForModes([])).toMatchObject({ photos: true, documents: false, description: false });
    expect(fieldsForModes(['part-number'])).toMatchObject({
      partNumber: true,
      photos: false,
      documents: false,
    });
    expect(fieldsForModes(['photo', 'document'])).toMatchObject({
      photos: true,
      documents: true,
      description: true,
    });
  });

  it('asks contextual clarification questions without repeating known details', async () => {
    const unknown = interpretDemo({ input: { text: 'round metal part' }, files: [] });
    const first = nextClarificationQuestions(unknown);
    expect(first.length).toBeGreaterThan(0);
    expect(first.length).toBeLessThanOrEqual(2);

    const known = interpretDemo({
      input: { partNumber: '6205-2RS', text: 'SKF bearing', dimensions: '25 mm bore' },
      files: [],
    });
    const followUps = nextClarificationQuestions(known);
    expect(followUps.every((question) => question.field !== 'readable_part_number_or_markings')).toBe(
      true
    );
    expect(followUps.every((question) => question.field !== 'manufacturer_name')).toBe(true);

    const session = await runIdentification('owner-a', { text: 'round metal part' });
    const continued = await continueIdentification('owner-a', session.id, [
      {
        questionId: session.questions[0]?.id || 'q-markings',
        field: session.questions[0]?.field || 'readable_part_number_or_markings',
        value: null,
        unknown: true,
      },
    ]);
    expect(continued.answers[0]?.unknown).toBe(true);
  });

  it('preserves an RFQ draft across serialization', () => {
    const draft = createRfqDraft({
      title: 'Need quote',
      notes: 'Conveyor spare',
      contactEmail: 'buyer@example.invalid',
      quantity: 2,
      partId: 'part-6205-2rs',
      sessionId: 'session-1',
    });
    const restored = parseRfqDraft(serializeRfqDraft(draft));
    expect(restored?.contactEmail).toBe('buyer@example.invalid');
    expect(restored?.notes).toBe('Conveyor spare');
    expect(restored?.partId).toBe('part-6205-2rs');
  });
});

describe('catalog, specifications, and supplier comparison', () => {
  it('filters demonstration catalog records and reports counts', () => {
    const bearings = browseCatalog({ category: 'bearings', manufacturer: 'SKF' });
    expect(bearings.length).toBeGreaterThan(0);
    expect(bearings.every((part) => part.isDemo && part.manufacturer === 'SKF')).toBe(true);
    expect(browseCatalog({ q: '6205' }).some((part) => part.partNumber === '6205-2RS')).toBe(true);
  });

  it('formats specification keys with readable labels and units', () => {
    expect(readableFieldLabel('readable_part_number_or_markings')).toBe('Part number or markings');
    expect(formatSpecification('bore_mm', '25')).toEqual({
      label: 'Bore diameter',
      display: '25 mm',
    });
    expect(formatSpecification('outer_diameter_mm', '52')).toEqual({
      label: 'Outside diameter',
      display: '52 mm',
    });
    expect(formatSpecification('width_mm', '15')).toEqual({ label: 'Width', display: '15 mm' });
  });

  it('presents supplier comparison without treating unknown commercial data as zero', () => {
    const part = getPart('part-6205-2rs')!;
    const unknown = DEMO_OFFERINGS.find((item) => item.id === 'off-6205-ohio')!;
    const known = DEMO_OFFERINGS.find((item) => item.id === 'off-6205-cleveland')!;
    const unknownRow = presentBuyerComparison(part, unknown, getSupplier(unknown.supplierId) || null, false);
    const knownRow = presentBuyerComparison(part, known, getSupplier(known.supplierId) || null, false);
    expect(unknown.priceCents).toBeNull();
    expect(unknownRow.itemPrice).toBe('Price unknown');
    expect(unknownRow.totalAcquisitionCost).toMatch(/Unknown/);
    expect(unknownRow.totalAcquisitionCost).not.toMatch(/\$0/);
    expect(knownRow.itemPrice).toBe('$18.45');
    expect(knownRow.shipping).toBe('Shipping unknown');
    expect(knownRow.totalAcquisitionCost).toMatch(/Unknown/);
    expect(scoreOffering(part, unknown).breakdown.some((item) => item.note === 'Price unknown')).toBe(
      true
    );
    expect(listOfferingsForPart(part.id).length).toBeGreaterThan(1);
    expect(DEMO_PARTS.every((item) => item.isDemo)).toBe(true);
  });
});

describe('mobile responsiveness', () => {
  it('uses responsive layout classes on buyer-facing surfaces', () => {
    const files = [
      'components/IdentifyWorkspace.tsx',
      'components/SiteHeader.tsx',
      'app/search/page.tsx',
      'app/compare/page.tsx',
      'app/page.tsx',
    ];
    for (const file of files) {
      const source = readFileSync(path.join(root, file), 'utf8');
      expect(source).toMatch(/md:|flex-wrap|overflow-x-auto/);
    }
  });
});

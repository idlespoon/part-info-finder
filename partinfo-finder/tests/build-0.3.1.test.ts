import { mkdtempSync } from 'fs';
import os from 'os';
import path from 'path';
import { beforeEach, describe, expect, it } from 'vitest';
import { interpretDemo } from '../lib/ai/demo-interpreter';
import { extractDimensions } from '../lib/ai/extract';
import { parseInterpretation } from '../lib/ai/schema';
import {
  CATALOG_CONTRACT_VERSION,
  parseApprovedProductRecord,
  toApprovedProductRecord,
} from '../lib/catalog/contract';
import { DEMO_PARTS } from '../lib/catalog/demo-catalog';
import { applyClarificationAnswers } from '../lib/clarify/engine';
import { continueIdentification, runIdentification } from '../lib/identify/pipeline';
import { matchProducts } from '../lib/match/engine';
import { resetIdentifyLimits } from '../lib/cost/limits';
import { resetLocalStoreForTests, saveRfq } from '../lib/store/local-store';

beforeEach(() => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'partintel-031-'));
  resetLocalStoreForTests(dir);
  resetIdentifyLimits();
  process.env.PARTINTEL_AI_MODE = 'demo';
  process.env.PARTINTEL_PAID_AI_AUTHORIZED = 'false';
});

describe('catalog integration contract 0.3.1', () => {
  it('maps demonstration records onto the versioned approved-product contract', () => {
    const part = DEMO_PARTS.find((item) => item.id === 'part-6205-2rs')!;
    const record = toApprovedProductRecord(part);
    expect(record.contractVersion).toBe(CATALOG_CONTRACT_VERSION);
    expect(record.canonicalProductId).toBe('part-6205-2rs');
    expect(record.manufacturer).toBe('SKF');
    expect(record.manufacturerPartNumber).toBe('6205-2RS');
    expect(record.productCategory).toBe('bearings');
    expect(record.specifications.bore_mm).toBe('25');
    expect(record.sourceReferences.length).toBeGreaterThan(0);
    expect(record.verificationStatus).toBe('verified');
    expect(record.supplierOffers.length).toBeGreaterThan(0);
    expect(record.dataFreshness.status).toBe('demo_seed');
    expect(record.supplierOffers.every((offer) => offer.confirmedLiveOffer === false)).toBe(true);
    expect(record.supplierOffers.some((offer) => offer.priceCents == null)).toBe(true);
    expect(() => parseApprovedProductRecord(record)).not.toThrow();
  });
});

describe('reliable identification 0.3.1', () => {
  it('reads dedicated dimension input without inventing specifications', () => {
    expect(extractDimensions('25 mm bore, 52 mm OD')).toEqual(expect.arrayContaining(['25 mm', '52 mm']));
    const result = interpretDemo({
      input: { text: 'SKF bearing', dimensions: '25 mm bore' },
      files: [],
    });
    expect(result.schemaVersion).toBe('0.3.1');
    expect(result.inventedSpecifications).toBe(false);
    expect(result.visibleDimensions.some((item) => /25\s*mm/i.test(item.value))).toBe(true);
    expect(() => parseInterpretation(result)).not.toThrow();
  });

  it('does not treat a partial part number as an exact documented match', () => {
    const matches = matchProducts(
      interpretDemo({ input: { partNumber: '6205', text: 'SKF bearing' }, files: [] })
    );
    expect(matches[0]?.part.partNumber).toBe('6205-2RS');
    expect(matches[0]?.classification).not.toBe('exact_documented_match');
    expect(matches[0]?.compatibilityVerified).toBe(false);
    expect(matches[0]?.evidence.technicalCompatibility.verified).toBe(false);
  });

  it('keeps AI interpretation, documented match, compatibility, and offers separate', () => {
    const matches = matchProducts(
      interpretDemo({ input: { partNumber: '6205-2RS', text: 'SKF bearing' }, files: [] })
    );
    const match = matches[0]!;
    expect(match.classification).toBe('exact_documented_match');
    expect(match.evidence.aiInterpretation.note).toMatch(/not verified engineering facts/i);
    expect(match.evidence.documentedProductMatch.documentedPartNumber).toBe('6205-2RS');
    expect(match.evidence.technicalCompatibility.basis).toBe('documented_exact_match');
    expect(match.evidence.supplierOfferVerification.confirmedLiveOffer).toBe(false);
  });

  it('normalizes clarification markings into searchable part numbers', () => {
    const interpretation = interpretDemo({ input: { text: 'round metal part' }, files: [] });
    const updated = applyClarificationAnswers(interpretation, [
      {
        questionId: 'q-markings',
        field: 'readable_part_number_or_markings',
        value: 'SKF 6205-2RS',
        unknown: false,
      },
    ]);
    expect(updated.searchParameters.partNumbers).toContain('6205-2RS');
    expect(updated.searchParameters.manufacturer).toBe('SKF');
    const matches = matchProducts(updated);
    expect(matches[0]?.classification).toBe('exact_documented_match');
  });
});

describe('identification to RFQ workflow', () => {
  it('identifies a documented part, preserves evidence, and submits an RFQ', async () => {
    const session = await runIdentification('owner-a', {
      partNumber: '6205-2RS',
      text: 'SKF bearing',
      dimensions: '25 mm bore',
    });
    expect(session.matches[0]?.part.id).toBe('part-6205-2rs');
    expect(session.interpretation?.mode).toBe('demo');
    expect(session.usage?.estimatedCostUsd).toBe(0);

    const clarified = await continueIdentification('owner-a', session.id, [
      {
        questionId: 'q-equipment',
        field: 'equipment_application',
        value: 'conveyor roller',
        unknown: false,
      },
    ]);
    expect(clarified.matches[0]?.evidence.documentedProductMatch.catalogPartId).toBe('part-6205-2rs');

    const rfq = saveRfq({
      id: 'rfq-031',
      ownerKey: 'owner-a',
      status: 'submitted',
      title: 'Identification RFQ',
      notes: 'Need quote for documented match',
      contactEmail: 'buyer@example.invalid',
      quantity: 1,
      partId: clarified.matches[0]?.part.id || null,
      offeringId: null,
      sessionId: clarified.id,
      evidenceFileIds: [],
      isDemo: true,
      createdAt: new Date().toISOString(),
    });
    expect(rfq.sessionId).toBe(clarified.id);
    expect(rfq.partId).toBe('part-6205-2rs');
    expect(rfq.isDemo).toBe(true);
  });
});

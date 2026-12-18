import { mkdtempSync } from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { interpretDemo } from '../lib/ai/demo-interpreter';
import { extractPartNumbers } from '../lib/ai/extract';
import { parseInterpretation } from '../lib/ai/schema';
import { getAiProvider, PaidAiNotAuthorizedError } from '../lib/ai/provider';
import { applyClarificationAnswers, nextClarificationQuestions } from '../lib/clarify/engine';
import { checkIdentifyLimit, estimateIdentificationCost, resetIdentifyLimits } from '../lib/cost/limits';
import { validateUpload } from '../lib/files/validate';
import { continueIdentification, runIdentification } from '../lib/identify/pipeline';
import { matchProducts, overallMatchConfidence } from '../lib/match/engine';
import { searchCatalog } from '../lib/catalog/repository';
import { scoreOffering } from '../lib/compare/score';
import { DEMO_OFFERINGS, DEMO_PARTS } from '../lib/catalog/demo-catalog';
import {
  canAccessFile,
  getStoredFile,
  resetLocalStoreForTests,
  saveRfq,
  saveUploadedFile,
} from '../lib/store/local-store';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const PDF = Buffer.from('%PDF-1.4\n(SKF 6205-2RS bearing)\n%%EOF');

beforeEach(() => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'partintel-'));
  resetLocalStoreForTests(dir);
  resetIdentifyLimits();
  process.env.PARTINTEL_AI_MODE = 'demo';
  process.env.PARTINTEL_PAID_AI_AUTHORIZED = 'false';
});

afterEach(() => {
  resetIdentifyLimits();
});

describe('image upload validation', () => {
  it('accepts a JPEG photograph', () => {
    const result = validateUpload({
      originalName: 'part.jpg',
      declaredMime: 'image/jpeg',
      bytes: JPEG,
      kind: 'image',
    });
    expect(result.ok).toBe(true);
  });

  it('rejects invalid files and mismatched types', () => {
    expect(
      validateUpload({
        originalName: 'notes.exe',
        declaredMime: 'application/octet-stream',
        bytes: Buffer.from('MZ'),
        kind: 'document',
      }).ok
    ).toBe(false);

    expect(
      validateUpload({
        originalName: 'part.jpg',
        declaredMime: 'image/jpeg',
        bytes: PDF,
        kind: 'image',
      }).ok
    ).toBe(false);

    expect(
      validateUpload({
        originalName: 'vector.svg',
        declaredMime: 'image/svg+xml',
        bytes: Buffer.from('<svg></svg>'),
        kind: 'image',
      }).ok
    ).toBe(false);
  });

  it('accepts PNG and PDF documentation', () => {
    expect(
      validateUpload({
        originalName: 'plate.png',
        declaredMime: 'image/png',
        bytes: PNG,
        kind: 'image',
      }).ok
    ).toBe(true);
    expect(
      validateUpload({
        originalName: 'sheet.pdf',
        declaredMime: 'application/pdf',
        bytes: PDF,
        kind: 'document',
      }).ok
    ).toBe(true);
  });
});

describe('natural language and part-number extraction', () => {
  it('extracts partial and full part numbers from text', () => {
    expect(extractPartNumbers('Need a 6205-2RS for the conveyor')).toContain('6205-2RS');
    expect(extractPartNumbers('looking for 6205')).toContain('6205');
  });

  it('interprets natural-language input without inventing specs', () => {
    const result = interpretDemo({
      input: { text: 'sealed bearing from a conveyor roller' },
      files: [],
    });
    expect(result.inventedSpecifications).toBe(false);
    expect(result.probableCategory?.value).toBe('bearings');
    expect(result.probableCategory?.kind).toBe('ai_hypothesis');
    expect(result.candidatePartNumbers).toHaveLength(0);
    expect(result.missingCriticalInformation).toContain('readable_part_number_or_markings');
  });

  it('validates structured AI responses', () => {
    const result = interpretDemo({
      input: { partNumber: '6205-2RS', text: 'SKF bearing' },
      files: [],
    });
    expect(() => parseInterpretation(result)).not.toThrow();
    expect(result.candidatePartNumbers[0]?.value).toMatch(/6205/);
    expect(result.manufacturerMarkings[0]?.kind).toBe('user_provided');
  });
});

describe('clarification and matching', () => {
  it('asks one or two high-value questions and allows unknown answers', () => {
    const interpretation = interpretDemo({
      input: { text: 'metal ring from a machine' },
      files: [],
    });
    const questions = nextClarificationQuestions(interpretation);
    expect(questions.length).toBeGreaterThan(0);
    expect(questions.length).toBeLessThanOrEqual(2);
    expect(questions[0]?.accepts).toContain('unknown');

    const updated = applyClarificationAnswers(interpretation, [
      { questionId: questions[0].id, field: questions[0].field, value: null, unknown: true },
    ]);
    expect(updated.missingCriticalInformation).not.toContain(questions[0].field);
  });

  it('classifies exact, supported, alternative, and insufficient matches', () => {
    const exact = matchProducts(
      interpretDemo({ input: { partNumber: '6205-2RS', text: 'SKF' }, files: [] })
    );
    expect(exact[0]?.classification).toBe('exact_documented_match');
    expect(exact[0]?.compatibilityVerified).toBe(true);

    const supported = matchProducts(
      interpretDemo({
        input: { text: 'SKF bearing', characteristics: '25 mm' },
        files: [],
      })
    );
    expect(['specification_supported_candidate', 'possible_alternative', 'exact_documented_match']).toContain(
      supported[0]?.classification || 'insufficient_evidence'
    );

    const weak = matchProducts(interpretDemo({ input: { text: 'something round' }, files: [] }));
    expect(overallMatchConfidence(weak)).toBe('insufficient_evidence');
  });

  it('does not treat visual similarity as verified compatibility', () => {
    const photoOnly = interpretDemo({
      input: {},
      files: [
        {
          id: 'img-1',
          sessionId: 's1',
          ownerKey: 'owner',
          originalName: 'looks-like-a-bearing.jpg',
          mimeType: 'image/jpeg',
          kind: 'image',
          sizeBytes: JPEG.length,
          sha256: 'abc',
          storagePath: 'private',
          createdAt: new Date().toISOString(),
        },
      ],
    });
    const matches = matchProducts(photoOnly);
    expect(matches.every((match) => match.compatibilityVerified === false)).toBe(true);
    expect(photoOnly.safetyFlags.some((flag) => /photograph/i.test(flag))).toBe(true);
  });
});

describe('pipeline, files, RFQ, and cost limits', () => {
  it('runs a demo identification session and records zero paid cost', async () => {
    const session = await runIdentification('owner-a', { partNumber: '6205-2RS', text: 'SKF bearing' });
    expect(session.matches[0]?.part.partNumber).toBe('6205-2RS');
    expect(session.usage?.estimatedCostUsd).toBe(0);
    expect(session.interpretation?.mode).toBe('demo');
  });

  it('continues after clarification', async () => {
    const session = await runIdentification('owner-a', { text: 'round metal part' });
    const question = session.questions[0];
    expect(question).toBeTruthy();
    const next = await continueIdentification('owner-a', session.id, [
      {
        questionId: question.id,
        field: question.field,
        value: '6205-2RS',
        unknown: false,
      },
    ]);
    expect(next.answers).toHaveLength(1);
  });

  it('blocks unauthorized file access', () => {
    const file = saveUploadedFile({
      sessionId: 's1',
      ownerKey: 'owner-a',
      originalName: 'part.jpg',
      mimeType: 'image/jpeg',
      kind: 'image',
      bytes: JPEG,
    });
    const stored = getStoredFile(file.id);
    expect(stored).toBeTruthy();
    expect(canAccessFile(stored!, 'owner-a')).toBe(true);
    expect(canAccessFile(stored!, 'owner-b')).toBe(false);
  });

  it('creates an RFQ with available evidence', () => {
    const rfq = saveRfq({
      id: 'rfq-1',
      ownerKey: 'owner-a',
      status: 'submitted',
      title: 'Need help identifying this',
      notes: 'Photo attached',
      contactEmail: 'buyer@example.invalid',
      quantity: 1,
      partId: null,
      offeringId: null,
      sessionId: null,
      evidenceFileIds: [],
      isDemo: true,
      createdAt: new Date().toISOString(),
    });
    expect(rfq.status).toBe('submitted');
    expect(rfq.isDemo).toBe(true);
  });

  it('enforces identification request limits', () => {
    resetIdentifyLimits();
    let lastOk = true;
    for (let i = 0; i < 21; i += 1) {
      lastOk = checkIdentifyLimit('owner-limit').ok;
    }
    expect(lastOk).toBe(false);
    expect(estimateIdentificationCost('demo', 3)).toBe(0);
    expect(estimateIdentificationCost('paid', 1)).toBeNull();
  });

  it('refuses paid AI without founder authorization', () => {
    process.env.PARTINTEL_AI_MODE = 'paid';
    process.env.PARTINTEL_PAID_AI_AUTHORIZED = 'false';
    expect(() => getAiProvider()).toThrow(PaidAiNotAuthorizedError);
  });
});

describe('preserved catalog, compare, and search', () => {
  it('finds catalog parts by partial number', () => {
    const results = searchCatalog('6205');
    expect(results.some((part) => part.partNumber === '6205-2RS')).toBe(true);
  });

  it('scores verified demo offerings without inventing unknown prices', () => {
    const part = DEMO_PARTS.find((item) => item.id === 'part-6205-2rs')!;
    const verified = DEMO_OFFERINGS.find((item) => item.id === 'off-6205-cleveland')!;
    const unknownPrice = DEMO_OFFERINGS.find((item) => item.id === 'off-6205-ohio')!;
    expect(scoreOffering(part, verified).score).toBeGreaterThan(scoreOffering(part, unknownPrice).score);
    expect(unknownPrice.priceCents).toBeNull();
  });
});

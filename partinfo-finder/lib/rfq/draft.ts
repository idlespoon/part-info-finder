export const RFQ_DRAFT_KEY = 'partintel_rfq_draft';

export interface RfqDraft {
  title: string;
  notes: string;
  contactEmail: string;
  quantity: number;
  partId?: string;
  offeringId?: string;
  sessionId?: string;
  evidenceFileIds?: string[];
  savedAt: string;
}

export function createRfqDraft(input: Omit<RfqDraft, 'savedAt'>): RfqDraft {
  return {
    ...input,
    quantity: Number.isFinite(input.quantity) && input.quantity > 0 ? input.quantity : 1,
    savedAt: new Date().toISOString(),
  };
}

export function parseRfqDraft(raw: string | null): RfqDraft | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<RfqDraft>;
    if (!value || typeof value !== 'object') return null;
    if (typeof value.contactEmail !== 'string' && typeof value.notes !== 'string') return null;
    return createRfqDraft({
      title: typeof value.title === 'string' ? value.title : 'Part identification RFQ',
      notes: typeof value.notes === 'string' ? value.notes : '',
      contactEmail: typeof value.contactEmail === 'string' ? value.contactEmail : '',
      quantity: typeof value.quantity === 'number' ? value.quantity : 1,
      partId: typeof value.partId === 'string' ? value.partId : undefined,
      offeringId: typeof value.offeringId === 'string' ? value.offeringId : undefined,
      sessionId: typeof value.sessionId === 'string' ? value.sessionId : undefined,
      evidenceFileIds: Array.isArray(value.evidenceFileIds)
        ? value.evidenceFileIds.filter((id): id is string => typeof id === 'string')
        : [],
    });
  } catch {
    return null;
  }
}

export function serializeRfqDraft(draft: RfqDraft): string {
  return JSON.stringify(draft);
}

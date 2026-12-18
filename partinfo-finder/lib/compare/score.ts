import type { CatalogOffering, CatalogPart } from '../types';

export interface ScoreBreakdown {
  score: number;
  breakdown: Array<{ factor: string; value: number; note: string }>;
  disclaimers: string[];
}

export function scoreOffering(part: CatalogPart, offering: CatalogOffering): ScoreBreakdown {
  const breakdown: ScoreBreakdown['breakdown'] = [];
  const disclaimers: string[] = [];
  let score = 0;

  if (offering.verificationStatus === 'verified') {
    score += 40;
    breakdown.push({ factor: 'verification', value: 40, note: 'Verified offering data' });
  } else {
    score += 10;
    breakdown.push({ factor: 'verification', value: 10, note: 'Unverified or pending offering' });
    disclaimers.push('Unverified commercial data cannot win a best-price claim by itself.');
  }

  if (offering.priceCents == null) {
    breakdown.push({ factor: 'price', value: 0, note: 'Price unknown' });
  } else if (offering.verificationStatus === 'verified') {
    score += 25;
    breakdown.push({ factor: 'price', value: 25, note: 'Verified documented price present' });
  } else {
    score += 5;
    breakdown.push({ factor: 'price', value: 5, note: 'Unverified price present' });
  }

  if (offering.leadTimeDays == null) {
    breakdown.push({ factor: 'lead_time', value: 0, note: 'Delivery time unknown' });
  } else {
    score += 15;
    breakdown.push({ factor: 'lead_time', value: 15, note: 'Documented delivery time present' });
  }

  if (part.isDemo || offering.isDemo) {
    disclaimers.push('Demo data. This is not live inventory or a confirmed commercial offer.');
    score = Math.min(score, 70);
  }

  return { score, breakdown, disclaimers };
}

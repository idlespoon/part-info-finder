import { UPLOAD_LIMITS } from '../config';

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function checkIdentifyLimit(ownerKey: string, now = Date.now()): { ok: boolean; remaining: number } {
  const current = buckets.get(ownerKey);
  if (!current || current.resetAt <= now) {
    buckets.set(ownerKey, { count: 1, resetAt: now + 60 * 60 * 1000 });
    return { ok: true, remaining: UPLOAD_LIMITS.identifyLimitPerHour - 1 };
  }
  if (current.count >= UPLOAD_LIMITS.identifyLimitPerHour) {
    return { ok: false, remaining: 0 };
  }
  current.count += 1;
  return { ok: true, remaining: UPLOAD_LIMITS.identifyLimitPerHour - current.count };
}

export function checkRfqLimit(ownerKey: string, now = Date.now()): { ok: boolean; remaining: number } {
  const key = `rfq:${ownerKey}`;
  const limit = Number(process.env.PARTINTEL_RFQ_LIMIT_PER_HOUR || 10);
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + 60 * 60 * 1000 });
    return { ok: true, remaining: limit - 1 };
  }
  if (current.count >= limit) {
    return { ok: false, remaining: 0 };
  }
  current.count += 1;
  return { ok: true, remaining: limit - current.count };
}

export function resetIdentifyLimits(): void {
  buckets.clear();
}

export function estimateIdentificationCost(mode: 'demo' | 'paid', requestCount: number): number | null {
  if (mode === 'demo') return 0;
  if (requestCount <= 0) return 0;
  return null;
}

export function checkHourlyLimit(key: string, limit: number, now = Date.now()): boolean {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + 60 * 60 * 1000 });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

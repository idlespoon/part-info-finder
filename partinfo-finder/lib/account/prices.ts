import { normalizePartNumber, normalizeText } from '../catalog/normalize';
import type { MaterialCost } from './types';

export const UNITS = ['each', 'foot', 'square foot', 'cubic yard', 'pound', 'gallon', 'box', 'roll', 'sheet'] as const;

/**
 * These limits follow the conditions of the former US antitrust "safety zone" for
 * sharing prices: five or more contributors, no contributor over 25%, and data more
 * than three months old. That guidance was withdrawn in 2023, so it is a cautious
 * floor and not legal protection. Get legal advice before loosening any of them.
 */
export const MIN_CONTRIBUTORS = 5;
export const MIN_AGE_MONTHS = 3;
export const MAX_AGE_MONTHS = 24;

export interface PriceSummary {
  typicalPrice: number;
  unit: string;
  contributors: number;
}

export function partKey(partNumber: string | null | undefined): string {
  return normalizePartNumber(partNumber || '');
}

export function manufacturerKey(manufacturer: string | null | undefined): string {
  return normalizeText(manufacturer || '');
}

export function monthsBefore(now: Date, months: number): string {
  const total = now.getUTCFullYear() * 12 + now.getUTCMonth() - months;
  const year = Math.floor(total / 12);
  const month = total - year * 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(now.getUTCDate(), lastDay))).toISOString().slice(0, 10);
}

/** Two significant figures, so a typical price never repeats one member's exact price. */
function roundPrice(value: number): number {
  return Number(value.toPrecision(2));
}

/**
 * Each member counts once per unit, using their latest purchase. Returns null rather
 * than a price whenever too few members have shared one.
 */
export function summarizePrices(costs: MaterialCost[], now = new Date()): PriceSummary | null {
  const newest = monthsBefore(now, MIN_AGE_MONTHS);
  const oldest = monthsBefore(now, MAX_AGE_MONTHS);
  const byUnit = new Map<string, Map<string, MaterialCost>>();
  for (const cost of costs) {
    if (!cost.shared || cost.purchasedOn >= newest || cost.purchasedOn < oldest) continue;
    const members = byUnit.get(cost.unit) || new Map<string, MaterialCost>();
    const previous = members.get(cost.userId);
    if (!previous || cost.purchasedOn > previous.purchasedOn) members.set(cost.userId, cost);
    byUnit.set(cost.unit, members);
  }

  const [largest] = [...byUnit.entries()].sort((a, b) => b[1].size - a[1].size);
  if (!largest || largest[1].size < MIN_CONTRIBUTORS) return null;

  const prices = [...largest[1].values()].map((cost) => cost.unitPrice).sort((a, b) => a - b);
  const middle = Math.floor(prices.length / 2);
  const median = prices.length % 2 ? prices[middle] : (prices[middle - 1] + prices[middle]) / 2;
  return { typicalPrice: roundPrice(median), unit: largest[0], contributors: prices.length };
}

export function formatPrice(value: number): string {
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value < 1 ? 4 : 2,
  });
}

import { formatDelivery, formatPrice } from '../format/labels';
import type { CatalogOffering, CatalogPart, CatalogSupplier } from '../types';
import { scoreOffering, type ScoreBreakdown } from './score';

export interface BuyerComparisonRow {
  offeringId: string;
  supplierName: string;
  compatibility: string;
  availability: string;
  itemPrice: string;
  shipping: string;
  totalAcquisitionCost: string;
  delivery: string;
  freshness: string;
  demo: boolean;
  score: ScoreBreakdown;
}

function knownNumber(value: number | null): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function presentBuyerComparison(
  part: CatalogPart,
  offering: CatalogOffering,
  supplier: CatalogSupplier | null,
  compatibilityVerified: boolean,
  compatibilityLabel?: string
): BuyerComparisonRow {
  const itemPriceKnown = knownNumber(offering.priceCents);
  const shippingKnown = false;
  const totalKnown = itemPriceKnown && shippingKnown;

  return {
    offeringId: offering.id,
    supplierName: supplier?.name || 'Supplier unknown',
    compatibility:
      compatibilityLabel ||
      (compatibilityVerified
        ? 'Documented exact match'
        : 'Technical compatibility is not verified'),
    availability:
      offering.quantityAvailable != null
        ? `${offering.quantityAvailable} documented`
        : offering.availabilityNote || 'Availability unknown',
    itemPrice: formatPrice(offering.priceCents),
    shipping: 'Shipping unknown',
    totalAcquisitionCost: totalKnown
      ? formatPrice(offering.priceCents)
      : 'Unknown — missing price or shipping is not treated as zero',
    delivery: formatDelivery(offering.leadTimeDays),
    freshness: offering.isDemo ? 'Demo seed data' : offering.verificationStatus,
    demo: part.isDemo || offering.isDemo,
    score: scoreOffering(part, offering),
  };
}

export function compareBuyerRows(a: BuyerComparisonRow, b: BuyerComparisonRow): number {
  const aUnknownCost = a.totalAcquisitionCost.startsWith('Unknown');
  const bUnknownCost = b.totalAcquisitionCost.startsWith('Unknown');
  if (aUnknownCost !== bUnknownCost) return aUnknownCost ? 1 : -1;
  return b.score.score - a.score.score;
}

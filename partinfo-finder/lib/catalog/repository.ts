import { DEMO_OFFERINGS, DEMO_PARTS, DEMO_SUPPLIERS } from './demo-catalog';
import { normalizePartNumber, normalizeText } from './normalize';
import type { CatalogOffering, CatalogPart, CatalogSupplier } from '../types';

export function listParts(): CatalogPart[] {
  return DEMO_PARTS;
}

export function getPart(id: string): CatalogPart | undefined {
  return DEMO_PARTS.find((part) => part.id === id);
}

export function getSupplier(id: string): CatalogSupplier | undefined {
  return DEMO_SUPPLIERS.find((supplier) => supplier.id === id);
}

export function listOfferingsForPart(partId: string): CatalogOffering[] {
  return DEMO_OFFERINGS.filter((offering) => offering.partId === partId && offering.status === 'active');
}

export function getOffering(id: string): CatalogOffering | undefined {
  return DEMO_OFFERINGS.find((offering) => offering.id === id);
}

export function searchCatalog(query: string): CatalogPart[] {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const normalized = normalizePartNumber(trimmed);
  const text = normalizeText(trimmed);
  return DEMO_PARTS.filter((part) => {
    if (normalized && part.normalizedPartNumber.includes(normalized)) return true;
    const haystack = normalizeText(
      [part.partNumber, part.title, part.description, part.manufacturer, part.category].join(' ')
    );
    return haystack.includes(text);
  });
}

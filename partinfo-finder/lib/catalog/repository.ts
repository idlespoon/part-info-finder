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

export interface CatalogBrowseFilters {
  q?: string;
  manufacturer?: string;
  category?: string;
}

export function listManufacturers(): string[] {
  return [...new Set(DEMO_PARTS.map((part) => part.manufacturer))].sort();
}

export function listCategories(): string[] {
  return [...new Set(DEMO_PARTS.map((part) => part.category))].sort();
}

export function browseCatalog(filters: CatalogBrowseFilters = {}): CatalogPart[] {
  const query = filters.q?.trim() || '';
  const manufacturer = filters.manufacturer?.trim() || '';
  const category = filters.category?.trim() || '';
  const normalized = normalizePartNumber(query);
  const text = normalizeText(query);

  return DEMO_PARTS.filter((part) => {
    if (manufacturer && part.manufacturer !== manufacturer) return false;
    if (category && part.category !== category) return false;
    if (!query) return true;
    if (normalized && part.normalizedPartNumber.includes(normalized)) return true;
    const haystack = normalizeText(
      [part.partNumber, part.title, part.description, part.manufacturer, part.category].join(' ')
    );
    return haystack.includes(text);
  });
}

export function searchCatalog(query: string): CatalogPart[] {
  const trimmed = query.trim();
  if (!trimmed) return [];
  return browseCatalog({ q: trimmed });
}

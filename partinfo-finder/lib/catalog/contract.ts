import { z } from 'zod';
import { getSupplier, listOfferingsForPart } from './repository';
import type { CatalogOffering, CatalogPart, VerificationStatus } from '../types';

export const CATALOG_CONTRACT_VERSION = '0.3.1' as const;

export const verificationStatusSchema = z.enum([
  'unverified',
  'pending',
  'verified',
  'rejected',
  'stale',
]);

export const dataFreshnessSchema = z.object({
  asOf: z.string().nullable(),
  status: z.enum(['current', 'stale', 'unknown', 'demo_seed']),
  source: z.string().min(1),
});

export const sourceReferenceSchema = z.object({
  sourceId: z.string().min(1),
  kind: z.enum(['demo_seed', 'manufacturer_document', 'supplier_feed', 'approved_import']),
  citation: z.string().min(1),
  retrievedAt: z.string().nullable(),
});

export const catalogOfferContractSchema = z.object({
  offeringId: z.string().min(1),
  supplierId: z.string().min(1),
  supplierName: z.string().nullable(),
  sku: z.string().nullable(),
  priceCents: z.number().int().nullable(),
  currency: z.string().min(1),
  leadTimeDays: z.number().int().nullable(),
  quantityAvailable: z.number().int().nullable(),
  verificationStatus: verificationStatusSchema,
  isDemo: z.boolean(),
  confirmedLiveOffer: z.literal(false),
  dataFreshness: dataFreshnessSchema,
});

export const approvedProductRecordSchema = z.object({
  contractVersion: z.literal(CATALOG_CONTRACT_VERSION),
  canonicalProductId: z.string().min(1),
  manufacturer: z.string().min(1),
  manufacturerPartNumber: z.string().min(1),
  productCategory: z.string().min(1),
  specifications: z.record(z.string(), z.string()),
  sourceReferences: z.array(sourceReferenceSchema).min(1),
  verificationStatus: verificationStatusSchema,
  supplierOffers: z.array(catalogOfferContractSchema),
  dataFreshness: dataFreshnessSchema,
  isDemo: z.boolean(),
});

export type DataFreshness = z.infer<typeof dataFreshnessSchema>;
export type SourceReference = z.infer<typeof sourceReferenceSchema>;
export type CatalogOfferContract = z.infer<typeof catalogOfferContractSchema>;
export type ApprovedProductRecord = z.infer<typeof approvedProductRecordSchema>;

const DEMO_AS_OF = '2026-12-18T00:00:00.000Z';

function demoFreshness(source: string): DataFreshness {
  return {
    asOf: DEMO_AS_OF,
    status: 'demo_seed',
    source,
  };
}

export function toCatalogOfferContract(offering: CatalogOffering): CatalogOfferContract {
  const supplier = getSupplier(offering.supplierId);
  return catalogOfferContractSchema.parse({
    offeringId: offering.id,
    supplierId: offering.supplierId,
    supplierName: supplier?.name ?? null,
    sku: offering.sku,
    priceCents: offering.priceCents,
    currency: offering.currency,
    leadTimeDays: offering.leadTimeDays,
    quantityAvailable: offering.quantityAvailable,
    verificationStatus: offering.verificationStatus,
    isDemo: offering.isDemo,
    confirmedLiveOffer: false,
    dataFreshness: demoFreshness(offering.isDemo ? 'demo_catalog_offering' : offering.verificationStatus),
  });
}

export function toApprovedProductRecord(part: CatalogPart): ApprovedProductRecord {
  const offers = listOfferingsForPart(part.id).map(toCatalogOfferContract);
  return approvedProductRecordSchema.parse({
    contractVersion: CATALOG_CONTRACT_VERSION,
    canonicalProductId: part.id,
    manufacturer: part.manufacturer,
    manufacturerPartNumber: part.partNumber,
    productCategory: part.category,
    specifications: part.specs,
    sourceReferences: [
      {
        sourceId: `${part.source}:${part.id}`,
        kind: part.isDemo ? 'demo_seed' : 'approved_import',
        citation: part.isDemo
          ? 'Labeled demonstration catalog record. Not live supplier data.'
          : part.source,
        retrievedAt: DEMO_AS_OF,
      },
    ],
    verificationStatus: part.verificationStatus as VerificationStatus,
    supplierOffers: offers,
    dataFreshness: demoFreshness(part.isDemo ? 'demo_catalog_part' : part.source),
    isDemo: part.isDemo,
  });
}

export function parseApprovedProductRecord(value: unknown): ApprovedProductRecord {
  return approvedProductRecordSchema.parse(value);
}

export function offerVerificationLabel(offer: CatalogOfferContract): string {
  if (offer.isDemo) {
    return 'Demo listing. Confirmed supplier offer: no.';
  }
  if (offer.verificationStatus !== 'verified') {
    return 'Supplier offer is not verified.';
  }
  return 'Documented supplier offer. Live inventory is not claimed.';
}

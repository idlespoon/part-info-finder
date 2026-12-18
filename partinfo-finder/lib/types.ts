export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected' | 'stale';
export type ListingStatus = 'draft' | 'active' | 'paused' | 'archived';
export type RfqStatus = 'draft' | 'submitted' | 'in_review' | 'quoted' | 'closed' | 'cancelled';
export type UserRole = 'buyer' | 'admin' | 'supplier';

export type EvidenceKind =
  | 'ai_hypothesis'
  | 'extracted_source'
  | 'verified_manufacturer_spec'
  | 'confirmed_supplier_offer'
  | 'user_provided'
  | 'unknown';

export type MatchClass =
  | 'exact_documented_match'
  | 'specification_supported_candidate'
  | 'possible_alternative'
  | 'insufficient_evidence';

export type FileKind = 'image' | 'document';

export interface CatalogPart {
  id: string;
  partNumber: string;
  normalizedPartNumber: string;
  manufacturer: string;
  category: string;
  title: string;
  description: string;
  specs: Record<string, string>;
  unitOfMeasure: string;
  isDemo: boolean;
  verificationStatus: VerificationStatus;
  source: string;
  safetyCritical: boolean;
}

export interface CatalogSupplier {
  id: string;
  name: string;
  slug: string;
  website: string | null;
  phone: string | null;
  email: string | null;
  city: string;
  region: string;
  isDemo: boolean;
  verificationStatus: VerificationStatus;
  status: ListingStatus;
}

export interface CatalogOffering {
  id: string;
  partId: string;
  supplierId: string;
  sku: string | null;
  priceCents: number | null;
  currency: string;
  minOrderQty: number | null;
  leadTimeDays: number | null;
  quantityAvailable: number | null;
  availabilityNote: string | null;
  isDemo: boolean;
  verificationStatus: VerificationStatus;
  status: ListingStatus;
}

export interface ObservedFact {
  field: string;
  value: string;
  kind: EvidenceKind;
  source: string;
}

export interface InterpretationResult {
  schemaVersion: '0.3.0' | '0.3.1';
  mode: 'demo' | 'paid';
  provider: string;
  observedFacts: ObservedFact[];
  inferences: ObservedFact[];
  probableCategory: ObservedFact | null;
  manufacturerMarkings: ObservedFact[];
  candidatePartNumbers: ObservedFact[];
  visibleDimensions: ObservedFact[];
  materialCharacteristics: ObservedFact[];
  equipmentApplication: ObservedFact | null;
  operatingRequirements: ObservedFact[];
  missingCriticalInformation: string[];
  safetyFlags: string[];
  searchParameters: {
    category: string | null;
    manufacturer: string | null;
    partNumbers: string[];
    keywords: string[];
    dimensions: string[];
  };
  inventedSpecifications: false;
}

export interface ClarificationQuestion {
  id: string;
  prompt: string;
  reason: string;
  accepts: Array<'text' | 'measurement' | 'photo' | 'unknown'>;
  field: string;
}

export interface ClarificationAnswer {
  questionId: string;
  field: string;
  value: string | null;
  unknown: boolean;
  photoFileId?: string;
}

export interface EvidenceLayers {
  aiInterpretation: {
    used: boolean;
    hypotheses: string[];
    note: string;
  };
  documentedProductMatch: {
    classification: MatchClass;
    catalogPartId: string;
    documentedPartNumber: string;
    manufacturer: string;
    note: string;
  };
  technicalCompatibility: {
    verified: boolean;
    basis: 'documented_exact_match' | 'not_verified';
    note: string;
  };
  supplierOfferVerification: {
    confirmedLiveOffer: false;
    note: string;
  };
}

export interface ProductMatch {
  part: CatalogPart;
  classification: MatchClass;
  score: number;
  reasons: string[];
  compatibilityVerified: false | true;
  visualSimilarityOnly: boolean;
  evidence: EvidenceLayers;
}

export interface StoredFile {
  id: string;
  sessionId: string;
  ownerKey: string;
  clerkUserId?: string | null;
  originalName: string;
  mimeType: string;
  kind: FileKind;
  sizeBytes: number;
  sha256: string;
  storagePath: string;
  createdAt: string;
}

export interface IdentifyInput {
  text?: string;
  partNumber?: string;
  equipment?: string;
  characteristics?: string;
  dimensions?: string;
  fileIds?: string[];
}

export interface IdentifySession {
  id: string;
  ownerKey: string;
  clerkUserId?: string | null;
  createdAt: string;
  updatedAt: string;
  input: IdentifyInput;
  interpretation: InterpretationResult | null;
  questions: ClarificationQuestion[];
  answers: ClarificationAnswer[];
  matches: ProductMatch[];
  status: 'collecting' | 'needs_clarification' | 'matched' | 'uncertain' | 'failed';
  usage: UsageRecord | null;
}

export interface UsageRecord {
  id: string;
  sessionId: string;
  ownerKey: string;
  mode: 'demo' | 'paid';
  provider: string;
  requestCount: number;
  estimatedCostUsd: number | null;
  createdAt: string;
}

export interface SupplierApplicationRecord {
  id: string;
  ownerKey: string;
  clerkUserId: string | null;
  companyName: string;
  contactEmail: string;
  notes: string;
  status: 'submitted' | 'in_review' | 'approved' | 'rejected';
  createdAt: string;
}

export interface AppUserRecord {
  id: string;
  clerkUserId: string;
  email: string | null;
  displayName: string | null;
  role: UserRole;
  companyName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RfqRecord {
  id: string;
  ownerKey: string;
  clerkUserId?: string | null;
  status: RfqStatus;
  title: string;
  notes: string;
  contactEmail: string;
  quantity: number;
  partId: string | null;
  offeringId: string | null;
  sessionId: string | null;
  evidenceFileIds: string[];
  isDemo: boolean;
  createdAt: string;
}

export interface ReferralRecord {
  id: string;
  ownerKey: string;
  clerkUserId?: string | null;
  offeringId: string;
  supplierId: string;
  destination: string | null;
  createdAt: string;
}

'use strict';

/**
 * PartIntel Supplier Discovery Agent — Build 0.1.2
 * Demonstration mode never invents real suppliers.
 * Live provider calls remain disabled until founder approval.
 */

const SCHEMA_VERSION = '0.1.2';
const AGENT_NAME = 'PartIntel - Supplier Discovery Agent';

const geo = require('./geo');
const provenance = require('./provenance');
const quality = require('./quality');
const licensing = require('./licensing');
const reviewQueue = require('./review-queue');
const registry = require('./providers/registry');
const demonstration = require('./providers/demonstration');
const retry = require('./retry');

const CATEGORIES = [
  'industrial_bearings',
  'electric_motors',
  'mechanical_power_transmission',
  'hydraulics',
  'pneumatics',
  'industrial_electrical',
  'general_mro',
  'all',
];

const RESEARCH_DEPTHS = ['Quick', 'Standard', 'Deep'];

const VERIFICATION_STATUSES = ['UNVERIFIED', 'REVIEW_REQUIRED', 'VERIFIED', 'REJECTED'];
const AUTOMATED_STATUSES = ['UNVERIFIED', 'REVIEW_REQUIRED'];

const DEFAULTS = {
  searchLocation: 'Cleveland, Ohio',
  searchRadiusMiles: 50,
  supplierCategory: 'all',
  maxCandidates: 20,
  researchDepth: 'Standard',
  researchMode: 'demonstration',
  providerId: 'demonstration',
};

const HARD_LIMITS = {
  maxCandidates: 50,
  maxResearchRequests: 80,
  maxAiRequests: 0,
  maxDurationMs: 120000,
  maxEstimatedCostUsd: 0,
  dailyRequestBudget: 0,
};

const PROVIDER_LIMITS = {
  demonstration: { maxRequestsPerRun: 1, dailyRequestBudget: 100, timeoutMs: 30000, maxEstimatedCostUsd: 0, paid: false },
  test_fixture: { maxRequestsPerRun: 1, dailyRequestBudget: 100, timeoutMs: 30000, maxEstimatedCostUsd: 0, paid: false },
  google_places: { maxRequestsPerRun: 0, dailyRequestBudget: 0, timeoutMs: 15000, maxEstimatedCostUsd: 0, paid: true },
  osm_overpass: { maxRequestsPerRun: 0, dailyRequestBudget: 0, timeoutMs: 25000, maxEstimatedCostUsd: 0, paid: false },
  osm_extract: { maxRequestsPerRun: 2, dailyRequestBudget: 5, timeoutMs: 120000, maxEstimatedCostUsd: 0, paid: false },
  census_geocoder: { maxRequestsPerRun: 0, dailyRequestBudget: 0, timeoutMs: 15000, maxEstimatedCostUsd: 0, paid: false },
};

const DEPTH_LIMITS = {
  Quick: { maxCandidates: 8, maxResearchRequests: 12, maxDurationMs: 30000 },
  Standard: { maxCandidates: 20, maxResearchRequests: 40, maxDurationMs: 120000 },
  Deep: { maxCandidates: 30, maxResearchRequests: 60, maxDurationMs: 120000 },
};

const SCORING_WEIGHTS = {
  productCategoryRelevance: 30,
  geographicRelevance: 25,
  catalogAvailability: 15,
  rfqCapability: 10,
  contactInformation: 10,
  marketplaceSuitability: 10,
};

const DEMO_CITY_COORDS = geo.DEMO_CITY_COORDS;
const DEMO_CATALOG = demonstration.DEMO_CATALOG;

function nowIso(clock) {
  return (clock ? clock() : new Date()).toISOString();
}

function createExecutionId(clock) {
  const ts = (clock ? clock() : new Date()).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const rand = Math.random().toString(36).slice(2, 10);
  return 'psd_' + ts + '_' + rand;
}

function asTrimmedString(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text === '' ? null : text;
}

function asBooleanOrNull(value) {
  if (value === true || value === false) return value;
  if (value === undefined || value === null || value === '') return null;
  const text = String(value).trim().toLowerCase();
  if (text === 'true' || text === 'yes' || text === '1') return true;
  if (text === 'false' || text === 'no' || text === '0') return false;
  return null;
}

function asNumber(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : NaN;
}

function normalizeState(value) {
  const text = asTrimmedString(value);
  if (!text) return null;
  const upper = text.toUpperCase();
  if (upper === 'OHIO') return 'OH';
  if (upper.length === 2) return upper;
  return text;
}

function normalizeCountry(value) {
  const text = asTrimmedString(value);
  if (!text) return null;
  const upper = text.toUpperCase();
  if (upper === 'USA' || upper === 'UNITED STATES' || upper === 'UNITED STATES OF AMERICA') return 'US';
  return upper;
}

function normalizeCompanyName(name) {
  const text = asTrimmedString(name);
  if (!text) return null;
  return text
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(incorporated|inc|llc|l l c|corp|corporation|co|company|ltd|limited|plc)\b/g, ' ')
    .replace(/\b(branch|the)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractDomain(website) {
  const text = asTrimmedString(website);
  if (!text) return null;
  try {
    if (typeof URL === 'function') {
      const withProtocol = /^https?:\/\//i.test(text) ? text : 'https://' + text;
      const url = new URL(withProtocol);
      return url.hostname.replace(/^www\./i, '').toLowerCase();
    }
  } catch (err) {
    // Fall through to a host parser that works in the n8n Code node sandbox.
  }
  const stripped = text.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
  const host = stripped.split('/')[0].split('?')[0].split('#')[0].trim().toLowerCase();
  return host || null;
}

function normalizePhone(phone) {
  const text = asTrimmedString(phone);
  if (!text) return null;
  const digits = text.replace(/\D/g, '');
  if (digits.length === 11 && digits.charAt(0) === '1') return digits.slice(1);
  return digits || null;
}

function normalizeStreet(street) {
  const text = asTrimmedString(street);
  if (!text) return null;
  return text
    .toLowerCase()
    .replace(/\bpkwy\b/g, 'parkway')
    .replace(/\bst\b/g, 'street')
    .replace(/\bave\b/g, 'avenue')
    .replace(/\brd\b/g, 'road')
    .replace(/\bln\b/g, 'lane')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseLocation(location) {
  const text = asTrimmedString(location) || DEFAULTS.searchLocation;
  const parts = text.split(',').map(function (part) { return part.trim(); }).filter(Boolean);
  const city = parts[0] || 'Cleveland';
  const state = normalizeState(parts[1] || 'OH');
  return { raw: text, city: city, state: state || 'OH' };
}

function cityKey(city, state) {
  return String(city || '').trim().toLowerCase() + '|' + String(normalizeState(state) || '').trim().toLowerCase();
}

function haversineMiles(a, b) {
  return geo.haversineMiles(a, b);
}

function estimateDistanceMiles(searchLocation, city, state) {
  const origin = parseLocation(searchLocation);
  const from = DEMO_CITY_COORDS[cityKey(origin.city, origin.state)];
  const to = DEMO_CITY_COORDS[cityKey(city, state)];
  if (!from || !to) return null;
  return Math.round(haversineMiles(from, to) * 10) / 10;
}

function stableCandidateId(record) {
  const basis = [
    record.companyName || '',
    record.normalizedCompanyName || '',
    record.city || '',
    record.state || '',
    record.postalCode || '',
    record.websiteDomain || '',
    record.streetAddress ? normalizeStreet(record.streetAddress) : '',
    record.publicBusinessPhone || '',
    (record.sourceReferences && record.sourceReferences[0] && record.sourceReferences[0].sourceId) || '',
    record.latitude === null || record.latitude === undefined ? '' : String(record.latitude),
    record.longitude === null || record.longitude === undefined ? '' : String(record.longitude),
  ].join('|').toLowerCase();
  let hash = 0;
  for (let i = 0; i < basis.length; i += 1) {
    hash = ((hash << 5) - hash + basis.charCodeAt(i)) | 0;
  }
  const slug = (record.normalizedCompanyName || 'unknown').replace(/[^a-z0-9]+/g, '').slice(0, 18);
  return 'cand_' + slug + '_' + Math.abs(hash).toString(16);
}

function emptySupplierRecord() {
  return {
    candidateId: null,
    companyName: null,
    normalizedCompanyName: null,
    website: null,
    websiteDomain: null,
    streetAddress: null,
    city: null,
    state: null,
    postalCode: null,
    country: null,
    publicBusinessPhone: null,
    publicBusinessEmail: null,
    productCategories: [],
    supplierSpecialization: null,
    catalogUrl: null,
    onlinePurchasingAvailable: null,
    rfqAvailable: null,
    geographicServiceArea: null,
    sourceReferences: [],
    verificationStatus: 'UNVERIFIED',
    duplicateStatus: 'UNIQUE',
    duplicateOf: null,
    branchOf: null,
    researchPriorityScore: null,
    scoreBreakdown: null,
    discoveryTimestamp: null,
    lastVerificationTimestamp: null,
    internalResearchNotes: null,
    isDemo: false,
    dataOrigin: null,
    distanceMiles: null,
    distanceType: 'STRAIGHT_LINE',
    drivingDistanceMiles: null,
    latitude: null,
    longitude: null,
    coordinateSource: null,
    geographicValidationStatus: 'INCOMPLETE',
    fieldProvenance: [],
    fieldConflicts: [],
    originalSourceValues: null,
    providerId: null,
    dataQualityScore: null,
    dataQualityBreakdown: null,
    matchConfidence: null,
    similarTo: null,
    parentCompany: null,
    subsidiaryOf: null,
    partnershipImplied: false,
    inventoryClaimed: false,
    pricingClaimed: false,
  };
}

function validateInput(rawInput) {
  const input = rawInput || {};
  const errors = [];
  const searchLocation = asTrimmedString(input.searchLocation) || DEFAULTS.searchLocation;
  const searchRadiusMiles = asNumber(input.searchRadiusMiles !== undefined ? input.searchRadiusMiles : input.searchRadius, DEFAULTS.searchRadiusMiles);
  const supplierCategory = (asTrimmedString(input.supplierCategory) || DEFAULTS.supplierCategory).toLowerCase().replace(/\s+/g, '_');
  const maxCandidates = asNumber(input.maxCandidates, DEFAULTS.maxCandidates);
  const researchDepthRaw = asTrimmedString(input.researchDepth) || DEFAULTS.researchDepth;
  const researchDepth = RESEARCH_DEPTHS.find(function (item) {
    return item.toLowerCase() === researchDepthRaw.toLowerCase();
  }) || researchDepthRaw;
  const researchMode = (asTrimmedString(input.researchMode) || DEFAULTS.researchMode).toLowerCase();
  const allowPaidAi = input.allowPaidAi === true;
  const authorizedResearchProvider = asTrimmedString(input.authorizedResearchProvider);
  const providerId = (asTrimmedString(input.providerId) || (researchMode === 'authorized' ? authorizedResearchProvider : null) || DEFAULTS.providerId).toLowerCase();
  const founderLiveResearchApproved = input.founderLiveResearchApproved === true;
  const founderSpendingAuthorizedUsd = asNumber(input.founderSpendingAuthorizedUsd, 0);

  if (!searchLocation) errors.push('Search location is required.');
  if (!Number.isFinite(searchRadiusMiles) || searchRadiusMiles < 1 || searchRadiusMiles > 250) {
    errors.push('Search radius must be a number between 1 and 250 miles.');
  }
  if (CATEGORIES.indexOf(supplierCategory) === -1) {
    errors.push('Supplier category must be one of: ' + CATEGORIES.join(', ') + '.');
  }
  if (!Number.isFinite(maxCandidates) || maxCandidates < 1 || maxCandidates > HARD_LIMITS.maxCandidates) {
    errors.push('Maximum candidates must be between 1 and ' + HARD_LIMITS.maxCandidates + '.');
  }
  if (RESEARCH_DEPTHS.indexOf(researchDepth) === -1) {
    errors.push('Research depth must be Quick, Standard, or Deep.');
  }
  if (['demonstration', 'authorized'].indexOf(researchMode) === -1) {
    errors.push('Research mode must be demonstration or authorized.');
  }
  if (allowPaidAi) {
    errors.push('Paid AI APIs are disabled and require founder approval.');
  }
  if (['demonstration', 'test_fixture', 'google_places', 'osm_overpass', 'osm_extract', 'census_geocoder'].indexOf(providerId) === -1) {
    errors.push('Unknown providerId.');
  }
  if (researchMode === 'authorized' && providerId === 'demonstration') {
    errors.push('Authorized research mode requires a non-demonstration provider.');
  }
  if (Number.isFinite(founderSpendingAuthorizedUsd) === false || founderSpendingAuthorizedUsd < 0) {
    errors.push('Founder spending authorization must be a number greater than or equal to 0.');
  }

  return {
    ok: errors.length === 0,
    errors: errors,
    value: {
      searchLocation: searchLocation,
      searchRadiusMiles: searchRadiusMiles,
      supplierCategory: supplierCategory,
      maxCandidates: maxCandidates,
      researchDepth: researchDepth,
      researchMode: researchMode,
      allowPaidAi: false,
      authorizedResearchProvider: authorizedResearchProvider,
      providerId: providerId,
      founderLiveResearchApproved: founderLiveResearchApproved,
      founderSpendingAuthorizedUsd: founderSpendingAuthorizedUsd,
    },
  };
}

function initializeLimits(validated) {
  const depth = DEPTH_LIMITS[validated.researchDepth] || DEPTH_LIMITS.Standard;
  return {
    maxCandidates: Math.min(validated.maxCandidates, depth.maxCandidates, HARD_LIMITS.maxCandidates),
    maxResearchRequests: Math.min(depth.maxResearchRequests, HARD_LIMITS.maxResearchRequests),
    maxAiRequests: HARD_LIMITS.maxAiRequests,
    maxDurationMs: Math.min(depth.maxDurationMs, HARD_LIMITS.maxDurationMs),
    maxEstimatedCostUsd: HARD_LIMITS.maxEstimatedCostUsd,
    researchRequestsUsed: 0,
    aiRequestsUsed: 0,
    estimatedCostUsd: 0,
    actualCostUsd: 0,
    unknownCosts: [],
  };
}

function sourceRef(fields) {
  return {
    sourceId: fields.sourceId,
    sourceType: fields.sourceType,
    title: fields.title,
    url: fields.url || null,
    retrievedAt: fields.retrievedAt,
    fieldsSupported: fields.fieldsSupported || [],
    notes: fields.notes || null,
  };
}

function discoverCandidates(validated, limits, clock) {
  const discoveredAt = nowIso(clock);
  const liveExtractApproved = validated.founderLiveResearchApproved === true && validated.providerId === 'osm_extract';
  const provider = registry.createProvider(validated.providerId, {
    liveRequestsEnabled: liveExtractApproved,
    founderApprovedLiveSource: validated.founderLiveResearchApproved,
    founderApprovedPaidProvider: false,
    founderSpendingAuthorizedUsd: validated.founderSpendingAuthorizedUsd,
    apiKey: null,
  });

  if (validated.providerId === 'demonstration') {
    const response = provider.searchSuppliers(validated);
    limits.researchRequestsUsed += 1;
    return {
      mode: 'demonstration',
      providerId: 'demonstration',
      fallbackReason: null,
      candidates: provider.normalizeProviderResponse(response),
      discoveredAt: discoveredAt,
      externalCommunications: false,
      metadata: provider.getSourceMetadata(),
      usage: provider.getUsageMetrics(),
    };
  }

  if (validated.providerId === 'test_fixture') {
    const response = provider.searchSuppliers(validated);
    limits.researchRequestsUsed += 1;
    return {
      mode: 'authorized',
      providerId: 'test_fixture',
      fallbackReason: 'Test fixture provider used. Records are not real supplier research.',
      candidates: provider.normalizeProviderResponse(response),
      discoveredAt: discoveredAt,
      externalCommunications: false,
      metadata: provider.getSourceMetadata(),
      usage: provider.getUsageMetrics(),
    };
  }

  if (validated.providerId === 'osm_extract') {
    if (!validated.founderLiveResearchApproved) {
      return {
        mode: 'blocked',
        providerId: 'osm_extract',
        fallbackReason: 'OSM extract research requires founder live-research approval.',
        errorCode: 'LIVE_REQUESTS_DISABLED',
        candidates: [],
        discoveredAt: discoveredAt,
        externalCommunications: false,
        blocked: true,
        metadata: provider.getSourceMetadata(),
        usage: provider.getUsageMetrics(),
      };
    }
    const response = provider.searchSuppliers(validated);
    limits.researchRequestsUsed += 1;
    return {
      mode: 'authorized',
      providerId: 'osm_extract',
      fallbackReason: null,
      candidates: provider.normalizeProviderResponse(response),
      discoveredAt: discoveredAt,
      externalCommunications: true,
      metadata: provider.getSourceMetadata(),
      usage: provider.getUsageMetrics(),
    };
  }

  try {
    provider.searchSuppliers(validated);
  } catch (err) {
    return {
      mode: 'blocked',
      providerId: validated.providerId,
      fallbackReason: err.message,
      errorCode: err.code || 'LIVE_REQUESTS_DISABLED',
      candidates: [],
      discoveredAt: discoveredAt,
      externalCommunications: false,
      blocked: true,
      metadata: provider.getSourceMetadata(),
      usage: provider.getUsageMetrics(),
    };
  }

  return {
    mode: 'blocked',
    providerId: validated.providerId,
    fallbackReason: 'Live research was not executed.',
    candidates: [],
    discoveredAt: discoveredAt,
    externalCommunications: false,
    blocked: true,
  };
}

function classifyDataOrigin(raw, discoveryProviderId) {
  const providerId = asTrimmedString(raw.providerId) || discoveryProviderId || 'demonstration';
  const isTestFixture = String(raw.fixtureId || '').indexOf('livefix-') === 0 ||
    providerId === 'test_fixture' || providerId === 'alt_fixture';
  if (isTestFixture) {
    return {
      providerId: providerId,
      isDemo: false,
      dataOrigin: 'TEST_FIXTURE_NOT_REAL_RESEARCH',
      sourceType: 'TEST_FIXTURE',
      title: 'PartIntel Build 0.1.2 labeled test fixture — not real supplier research',
      notes: 'Test fixture. Not a real supplier and not commercial research.',
      prefix: 'TEST FIXTURE — ',
    };
  }
  if (providerId === 'demonstration' || discoveryProviderId === 'demonstration') {
    return {
      providerId: 'demonstration',
      isDemo: true,
      dataOrigin: 'SYNTHETIC_DEMONSTRATION',
      sourceType: 'SYNTHETIC_FIXTURE',
      title: 'PartIntel Build 0.1.1 labeled demonstration fixture',
      notes: 'Synthetic demonstration record. Not a real supplier and not commercial research.',
      prefix: 'DEMO RECORD — ',
    };
  }
  return {
    providerId: providerId,
    isDemo: false,
    dataOrigin: 'SOURCE_DISCOVERED_UNVERIFIED',
    sourceType: 'AUTHORIZED_SOURCE',
    title: 'Source-reported supplier candidate',
    notes: 'Source discovery is not proof of supplier partnership, inventory, pricing, or compatibility.',
    prefix: 'UNVERIFIED SOURCE CANDIDATE — ',
  };
}

function extractBusinessInformation(raw, discoveredAt, discoveryProviderId) {
  const record = emptySupplierRecord();
  record.companyName = asTrimmedString(raw.companyName);
  record.website = asTrimmedString(raw.website);
  record.streetAddress = asTrimmedString(raw.streetAddress);
  record.city = asTrimmedString(raw.city);
  record.state = asTrimmedString(raw.state);
  record.postalCode = asTrimmedString(raw.postalCode);
  record.country = asTrimmedString(raw.country);
  record.publicBusinessPhone = asTrimmedString(raw.publicBusinessPhone);
  record.publicBusinessEmail = asTrimmedString(raw.publicBusinessEmail);
  record.productCategories = Array.isArray(raw.productCategories) ? raw.productCategories.slice() : [];
  record.supplierSpecialization = asTrimmedString(raw.supplierSpecialization);
  record.catalogUrl = asTrimmedString(raw.catalogUrl);
  record.onlinePurchasingAvailable = asBooleanOrNull(raw.onlinePurchasingAvailable);
  record.rfqAvailable = asBooleanOrNull(raw.rfqAvailable);
  record.geographicServiceArea = asTrimmedString(raw.geographicServiceArea);
  record.latitude = raw.latitude === undefined || raw.latitude === null || raw.latitude === '' ? null : Number(raw.latitude);
  record.longitude = raw.longitude === undefined || raw.longitude === null || raw.longitude === '' ? null : Number(raw.longitude);
  record.coordinateSource = asTrimmedString(raw.coordinateSource);
  const origin = classifyDataOrigin(raw, discoveryProviderId);
  record.providerId = origin.providerId;
  record.originalSourceValues = {
    companyName: raw.companyName === undefined ? null : raw.companyName,
    website: raw.website === undefined ? null : raw.website,
    streetAddress: raw.streetAddress === undefined ? null : raw.streetAddress,
    city: raw.city === undefined ? null : raw.city,
    state: raw.state === undefined ? null : raw.state,
    postalCode: raw.postalCode === undefined ? null : raw.postalCode,
    publicBusinessPhone: raw.publicBusinessPhone === undefined ? null : raw.publicBusinessPhone,
    latitude: raw.latitude === undefined ? null : raw.latitude,
    longitude: raw.longitude === undefined ? null : raw.longitude,
  };
  record.isDemo = origin.isDemo;
  record.dataOrigin = origin.dataOrigin;
  record.discoveryTimestamp = discoveredAt;
  record.lastVerificationTimestamp = null;
  record.partnershipImplied = false;
  record.inventoryClaimed = false;
  record.pricingClaimed = false;
  record.sourceReferences = [
    sourceRef({
      sourceId: raw.providerRecordId ? ('src_' + record.providerId + '_' + raw.providerRecordId) : ('src_' + (raw.fixtureId || 'unknown')),
      sourceType: origin.sourceType,
      title: origin.title,
      url: raw.sourceUrl || null,
      retrievedAt: discoveredAt,
      fieldsSupported: [
        'companyName', 'website', 'streetAddress', 'city', 'state', 'postalCode', 'country',
        'publicBusinessPhone', 'publicBusinessEmail', 'productCategories', 'supplierSpecialization',
        'catalogUrl', 'onlinePurchasingAvailable', 'rfqAvailable', 'geographicServiceArea',
        'latitude', 'longitude',
      ],
      notes: origin.notes,
    }),
  ];
  record.internalResearchNotes = origin.prefix +
    (raw.fixtureId || raw.providerRecordId || 'unknown') +
    '. Source discovery does not imply partnership, inventory, pricing, delivery, or technical compatibility.';
  record.fieldProvenance = provenance.buildFieldProvenance(record, record.sourceReferences[0]);
  return record;
}

function normalizeSupplierRecord(record, validated) {
  const next = Object.assign(emptySupplierRecord(), record);
  next.normalizedCompanyName = normalizeCompanyName(record.companyName);
  next.websiteDomain = extractDomain(record.website);
  next.state = normalizeState(record.state);
  next.country = normalizeCountry(record.country);
  next.publicBusinessPhone = record.publicBusinessPhone;
  const geography = geo.validateGeography(next, validated.searchLocation, { allowDemoCityCentroid: next.isDemo === true });
  next.latitude = geography.latitude;
  next.longitude = geography.longitude;
  next.distanceMiles = geography.distanceMiles;
  next.distanceType = geography.distanceType;
  next.drivingDistanceMiles = null;
  next.geographicValidationStatus = geography.geographicValidationStatus;
  next.coordinateSource = geography.coordinateSource;
  next.candidateId = stableCandidateId(next);
  next.fieldProvenance = provenance.buildFieldProvenance(next, next.sourceReferences[0]);
  if (!next.productCategories) next.productCategories = [];
  next.productCategories = next.productCategories
    .map(function (item) { return String(item).trim().toLowerCase().replace(/\s+/g, '_'); })
    .filter(Boolean);
  return next;
}

function namesLookRelated(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  return a.indexOf(b) !== -1 || b.indexOf(a) !== -1;
}

function classifyRelationship(left, right) {
  const sameName = left.normalizedCompanyName && left.normalizedCompanyName === right.normalizedCompanyName;
  const relatedName = namesLookRelated(left.normalizedCompanyName, right.normalizedCompanyName);
  const sameDomain = left.websiteDomain && left.websiteDomain === right.websiteDomain;
  const samePhone = normalizePhone(left.publicBusinessPhone) &&
    normalizePhone(left.publicBusinessPhone) === normalizePhone(right.publicBusinessPhone);
  const sameCity = left.city && right.city && left.city.toLowerCase() === right.city.toLowerCase();
  const samePostal = left.postalCode && right.postalCode && left.postalCode === right.postalCode;
  const sameStreet = normalizeStreet(left.streetAddress) &&
    normalizeStreet(left.streetAddress) === normalizeStreet(right.streetAddress);
  const differentCity = left.city && right.city && left.city.toLowerCase() !== right.city.toLowerCase();
  const differentStreet = normalizeStreet(left.streetAddress) && normalizeStreet(right.streetAddress) &&
    normalizeStreet(left.streetAddress) !== normalizeStreet(right.streetAddress);

  if ((sameDomain || relatedName) && (differentCity || differentStreet) && !(sameCity && sameStreet)) {
    return { status: 'BRANCH', reason: 'Related name or domain with a different location; treated as a separate branch.' };
  }
  if (sameName && sameCity && (samePostal || sameStreet || samePhone || sameDomain)) {
    return { status: 'DUPLICATE', reason: 'Matching normalized name and location identifiers.' };
  }
  if (sameDomain && sameCity && (sameStreet || samePostal || samePhone)) {
    return { status: 'DUPLICATE', reason: 'Matching website domain and location identifiers.' };
  }
  if (samePhone && samePostal && relatedName) {
    return { status: 'DUPLICATE', reason: 'Matching public phone, postal code, and related name.', confidence: 0.92 };
  }
  if (relatedName && sameCity && !sameStreet && !samePostal) {
    return { status: 'SIMILAR_NAME', reason: 'Similar names in the same city without matching location identifiers. Records were not merged.', confidence: 0.55 };
  }
  if (relatedName && !sameCity) {
    return { status: 'BRANCH', reason: 'Related name at a different location; treated as a separate branch.', confidence: 0.7 };
  }
  const leftParent = left.parentCompany || left.companyName;
  const rightParent = right.parentCompany || right.companyName;
  if (left.subsidiaryOf && normalizeCompanyName(left.subsidiaryOf) === right.normalizedCompanyName) {
    return { status: 'PARENT_SUBSIDIARY', reason: 'Parent/subsidiary relationship flagged; records were not merged.', confidence: 0.6 };
  }
  if (right.subsidiaryOf && normalizeCompanyName(right.subsidiaryOf) === left.normalizedCompanyName) {
    return { status: 'PARENT_SUBSIDIARY', reason: 'Parent/subsidiary relationship flagged; records were not merged.', confidence: 0.6 };
  }
  if (leftParent && rightParent && left.websiteDomain && left.websiteDomain === right.websiteDomain && left.normalizedCompanyName !== right.normalizedCompanyName) {
    return { status: 'SIMILAR_NAME', reason: 'Shared domain with different names. Records were not merged.', confidence: 0.5 };
  }
  return { status: 'UNIQUE', reason: null, confidence: 0 };
}

function identifyDuplicates(records) {
  const output = records.map(function (record) {
    return Object.assign({}, record, {
      duplicateStatus: 'UNIQUE',
      duplicateOf: null,
      branchOf: null,
      matchConfidence: null,
      similarTo: null,
    });
  });

  for (let i = 0; i < output.length; i += 1) {
    for (let j = 0; j < i; j += 1) {
      const relation = classifyRelationship(output[i], output[j]);
      const conflicts = provenance.detectFieldConflicts(output[j].fieldProvenance, output[i].fieldProvenance);
      if (relation.status === 'DUPLICATE') {
        output[i].duplicateStatus = 'DUPLICATE';
        output[i].duplicateOf = output[j].candidateId;
        output[i].matchConfidence = relation.confidence || 0.9;
        output[i].verificationStatus = 'REVIEW_REQUIRED';
        output[i].sourceReferences = (output[i].sourceReferences || []).concat(output[j].sourceReferences || []);
        if (conflicts.length) {
          output[i].fieldConflicts = conflicts;
        }
        output[i].internalResearchNotes = (output[i].internalResearchNotes || '') + ' Duplicate check: ' + relation.reason;
        break;
      }
      if (relation.status === 'BRANCH' && output[i].duplicateStatus !== 'DUPLICATE' && output[i].duplicateStatus !== 'CONFLICTING') {
        output[i].duplicateStatus = 'BRANCH';
        output[i].branchOf = output[j].candidateId;
        output[i].matchConfidence = relation.confidence || 0.7;
        output[i].internalResearchNotes = (output[i].internalResearchNotes || '') + ' Branch check: ' + relation.reason;
      }
      if ((relation.status === 'SIMILAR_NAME' || relation.status === 'PARENT_SUBSIDIARY') && output[i].duplicateStatus === 'UNIQUE') {
        output[i].duplicateStatus = relation.status;
        output[i].similarTo = output[j].candidateId;
        output[i].matchConfidence = relation.confidence;
        output[i].verificationStatus = 'REVIEW_REQUIRED';
        output[i].internalResearchNotes = (output[i].internalResearchNotes || '') + ' ' + relation.reason;
      }
    }
  }
  return output;
}

function validateSourceReferences(record) {
  const issues = [];
  if (!Array.isArray(record.sourceReferences) || record.sourceReferences.length === 0) {
    issues.push('Missing source references.');
  } else {
    record.sourceReferences.forEach(function (source, index) {
      if (!source.sourceId || !source.sourceType || !source.retrievedAt) {
        issues.push('Source reference ' + index + ' is incomplete.');
      }
    });
  }

  const factualFields = [
    'companyName', 'website', 'streetAddress', 'city', 'state', 'postalCode',
    'publicBusinessPhone', 'publicBusinessEmail', 'catalogUrl',
  ];
  factualFields.forEach(function (field) {
    if (record[field] !== null && record[field] !== undefined && record[field] !== '') {
      const supported = (record.sourceReferences || []).some(function (source) {
        return Array.isArray(source.fieldsSupported) && source.fieldsSupported.indexOf(field) !== -1;
      });
      if (!supported) issues.push('Field ' + field + ' lacks a supporting source reference.');
    }
  });

  return {
    ok: issues.length === 0,
    issues: issues,
  };
}

function scoreCategory(record, validated) {
  if (!record.productCategories || record.productCategories.length === 0) return 0;
  if (validated.supplierCategory === 'all') {
    const overlap = record.productCategories.some(function (category) {
      return CATEGORIES.indexOf(category) !== -1 && category !== 'all';
    });
    return overlap ? SCORING_WEIGHTS.productCategoryRelevance : 0;
  }
  return record.productCategories.indexOf(validated.supplierCategory) !== -1
    ? SCORING_WEIGHTS.productCategoryRelevance
    : 0;
}

function scoreGeography(record, validated) {
  if (record.distanceMiles === null || record.distanceMiles === undefined) {
    const origin = parseLocation(validated.searchLocation);
    if (record.city && record.city.toLowerCase() === origin.city.toLowerCase()) return 20;
    if (record.state && record.state === origin.state) return 10;
    return 0;
  }
  if (record.distanceMiles > validated.searchRadiusMiles) return 0;
  if (record.distanceMiles <= 10) return 25;
  if (record.distanceMiles <= 25) return 20;
  return 15;
}

function scoreContacts(record) {
  const hasPhone = Boolean(record.publicBusinessPhone);
  const hasEmail = Boolean(record.publicBusinessEmail);
  if (hasPhone && hasEmail) return 10;
  if (hasPhone || hasEmail) return 6;
  if (record.website) return 3;
  return 0;
}

function scoreMarketplace(record) {
  let score = 0;
  if (record.onlinePurchasingAvailable === true) score += 4;
  if (record.productCategories && record.productCategories.length > 0) score += 3;
  if (record.website) score += 3;
  return Math.min(score, SCORING_WEIGHTS.marketplaceSuitability);
}

function calculatePriorityScore(record, validated) {
  const breakdown = {
    productCategoryRelevance: scoreCategory(record, validated),
    geographicRelevance: scoreGeography(record, validated),
    catalogAvailability: record.catalogUrl ? SCORING_WEIGHTS.catalogAvailability : 0,
    rfqCapability: record.rfqAvailable === true ? SCORING_WEIGHTS.rfqCapability : 0,
    contactInformation: scoreContacts(record),
    marketplaceSuitability: scoreMarketplace(record),
    note: 'Research priority only. This is not a supplier quality or reliability rating.',
  };
  const total = breakdown.productCategoryRelevance +
    breakdown.geographicRelevance +
    breakdown.catalogAvailability +
    breakdown.rfqCapability +
    breakdown.contactInformation +
    breakdown.marketplaceSuitability;
  return { total: total, breakdown: breakdown };
}

function applyAutomatedVerification(record, sourceCheck) {
  if (record.verificationStatus === 'VERIFIED' || record.verificationStatus === 'REJECTED') {
    record.verificationStatus = 'REVIEW_REQUIRED';
    record.internalResearchNotes = (record.internalResearchNotes || '') +
      ' Automated workflow cannot assign VERIFIED or REJECTED.';
  }
  const missingCritical = !record.companyName || (!record.website && !record.publicBusinessPhone && !record.streetAddress);
  if (record.duplicateStatus === 'DUPLICATE' || record.duplicateStatus === 'CONFLICTING' || record.duplicateStatus === 'SIMILAR_NAME' || !sourceCheck.ok || missingCritical || record.isDemo || record.dataOrigin === 'TEST_FIXTURE_NOT_REAL_RESEARCH') {
    record.verificationStatus = 'REVIEW_REQUIRED';
  } else if (AUTOMATED_STATUSES.indexOf(record.verificationStatus) === -1) {
    record.verificationStatus = 'UNVERIFIED';
  }
  return record;
}

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const text = Array.isArray(value) ? value.join('|') : String(value);
  if (/[",\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
  return text;
}

function toCsv(records) {
  const headers = [
    'candidateId', 'companyName', 'normalizedCompanyName', 'website', 'websiteDomain',
    'streetAddress', 'city', 'state', 'postalCode', 'country', 'publicBusinessPhone',
    'publicBusinessEmail', 'productCategories', 'supplierSpecialization', 'catalogUrl',
    'onlinePurchasingAvailable', 'rfqAvailable', 'geographicServiceArea', 'verificationStatus',
    'duplicateStatus', 'duplicateOf', 'branchOf', 'researchPriorityScore', 'discoveryTimestamp',
    'lastVerificationTimestamp', 'isDemo', 'dataOrigin', 'distanceMiles', 'sourceReferences',
    'internalResearchNotes', 'dataQualityScore', 'geographicValidationStatus', 'latitude', 'longitude',
    'providerId', 'fieldProvenance',
  ];
  const lines = [headers.join(',')];
  records.forEach(function (record) {
    lines.push(headers.map(function (header) {
      if (header === 'sourceReferences' || header === 'fieldProvenance') return csvEscape(JSON.stringify(record[header] || []));
      return csvEscape(record[header]);
    }).join(','));
  });
  return lines.join('\n') + '\n';
}

function getFs() {
  if (typeof require === 'function') {
    try {
      return { fs: require('fs'), path: require('path') };
    } catch (err) {
      return null;
    }
  }
  return null;
}

function ensureDir(fs, dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function loadStore(storeDir) {
  const io = getFs();
  const empty = { schemaVersion: SCHEMA_VERSION, candidates: [], runs: [], reviews: [], usageLedger: [] };
  if (!io) throw new Error('Filesystem access is required for local staging storage.');
  const storePath = io.path.join(storeDir, 'store.json');
  if (!io.fs.existsSync(storePath)) return empty;
  const parsed = JSON.parse(io.fs.readFileSync(storePath, 'utf8'));
  parsed.candidates = parsed.candidates || [];
  parsed.runs = parsed.runs || [];
  parsed.reviews = parsed.reviews || [];
  parsed.usageLedger = parsed.usageLedger || [];
  parsed.schemaVersion = parsed.schemaVersion || SCHEMA_VERSION;
  return parsed;
}

function saveStore(storeDir, store) {
  const io = getFs();
  if (!io) throw new Error('Filesystem access is required for local staging storage.');
  ensureDir(io.fs, storeDir);
  ensureDir(io.fs, io.path.join(storeDir, 'exports'));
  const storePath = io.path.join(storeDir, 'store.json');
  io.fs.writeFileSync(storePath, JSON.stringify(store, null, 2));
  return storePath;
}

function primarySourceId(record) {
  return record && record.sourceReferences && record.sourceReferences[0] && record.sourceReferences[0].sourceId
    ? record.sourceReferences[0].sourceId
    : null;
}

function findExistingCandidateIndex(store, record) {
  const byId = store.candidates.findIndex(function (existing) {
    return existing.candidateId === record.candidateId;
  });
  if (byId !== -1) return byId;
  const sourceId = primarySourceId(record);
  if (!sourceId) return -1;
  return store.candidates.findIndex(function (existing) {
    return primarySourceId(existing) === sourceId;
  });
}

function preserveExistingCandidateIds(store, records) {
  const idMap = {};
  records.forEach(function (record) {
    const index = findExistingCandidateIndex(store, record);
    if (index !== -1 && store.candidates[index].candidateId !== record.candidateId) {
      idMap[record.candidateId] = store.candidates[index].candidateId;
    }
  });
  records.forEach(function (record) {
    if (idMap[record.candidateId]) record.candidateId = idMap[record.candidateId];
    if (record.duplicateOf && idMap[record.duplicateOf]) record.duplicateOf = idMap[record.duplicateOf];
    if (record.branchOf && idMap[record.branchOf]) record.branchOf = idMap[record.branchOf];
    if (record.similarTo && idMap[record.similarTo]) record.similarTo = idMap[record.similarTo];
  });
  return records;
}

function upsertCandidates(store, records) {
  records.forEach(function (record) {
    licensing.assertPersistenceAllowed(record.providerId || 'demonstration', record);
    const index = findExistingCandidateIndex(store, record);
    if (index === -1) store.candidates.push(record);
    else {
      const previous = store.candidates[index];
      const preservedStatus = previous.verificationStatus === 'VERIFIED' || previous.verificationStatus === 'REJECTED'
        ? previous.verificationStatus
        : record.verificationStatus;
      store.candidates[index] = Object.assign({}, previous, record, {
        candidateId: previous.candidateId,
        verificationStatus: preservedStatus,
        lastVerificationTimestamp: previous.lastVerificationTimestamp || record.lastVerificationTimestamp,
      });
    }
  });
}

function persistRun(options, payload) {
  const storeDir = options.storeDir;
  const store = loadStore(storeDir);
  preserveExistingCandidateIds(store, payload.candidates);
  upsertCandidates(store, payload.candidates);
  store.runs.push(payload.summary);
  store.schemaVersion = SCHEMA_VERSION;
  store.usageLedger.push({
    executionId: payload.summary.executionId,
    providerId: payload.summary.providerId || 'demonstration',
    requestCount: payload.summary.usage.researchRequestsUsed,
    estimatedCostUsd: payload.summary.usage.estimatedCostUsd,
    actualCostUsd: payload.summary.usage.actualCostUsd,
    recordedAt: payload.summary.finishedAt,
  });
  saveStore(storeDir, store);

  const io = getFs();
  const exportDir = io.path.join(storeDir, 'exports');
  const jsonName = payload.summary.executionId + '.json';
  const csvName = payload.summary.executionId + '.csv';
  const jsonPath = io.path.join(exportDir, jsonName);
  const csvPath = io.path.join(exportDir, csvName);
  const jsonBody = JSON.stringify({
    summary: payload.summary,
    candidates: payload.candidates,
    scoringWeights: SCORING_WEIGHTS,
    dataQualityWeights: quality.DATA_QUALITY_WEIGHTS,
  }, null, 2);
  const csvBody = toCsv(payload.candidates);
  io.fs.writeFileSync(jsonPath, jsonBody);
  io.fs.writeFileSync(csvPath, csvBody);
  io.fs.writeFileSync(io.path.join(storeDir, 'latest.json'), jsonBody);
  io.fs.writeFileSync(io.path.join(storeDir, 'latest.csv'), csvBody);
  return {
    storePath: io.path.join(storeDir, 'store.json'),
    jsonPath: jsonPath,
    csvPath: csvPath,
    latestJsonPath: io.path.join(storeDir, 'latest.json'),
    latestCsvPath: io.path.join(storeDir, 'latest.csv'),
    candidateCount: store.candidates.length,
  };
}

function isPresentReviewValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string' && value.trim() === '') return false;
  if (Array.isArray(value) && value.length === 0) return false;
  return true;
}

function approvedPresentFields(candidate, fieldsApproved) {
  const requested = Array.isArray(fieldsApproved) ? fieldsApproved : [];
  return requested.filter(function (fieldName) {
    return isPresentReviewValue(candidate[fieldName]);
  });
}

function applyHumanReview(storeDir, request) {
  if (Array.isArray(request)) {
    throw new Error('Bulk review submissions are not allowed.');
  }
  const candidateId = asTrimmedString(request && request.candidateId);
  const reviewer = asTrimmedString(request && request.reviewer);
  const authorized = request && request.authorizedHumanReviewer === true;
  const reviewAction = asTrimmedString(request && request.reviewAction);
  const reviewNotes = asTrimmedString(request && request.reviewNotes);
  const submissionId = asTrimmedString(request && request.submissionId);
  if (!candidateId) throw new Error('candidateId is required.');
  if (!/^cand_[A-Za-z0-9_]+$/.test(candidateId)) {
    throw new Error('Invalid candidate ID.');
  }
  const store = loadStore(storeDir);
  const candidate = store.candidates.find(function (item) { return item.candidateId === candidateId; });
  if (!candidate) throw new Error('Candidate not found.');
  if (submissionId && store.reviews.some(function (item) { return item.submissionId === submissionId; })) {
    throw new Error('Duplicate submission rejected.');
  }

  const notesOnly = reviewAction === 'SAVE_NOTES';
  let status = notesOnly ? candidate.verificationStatus : asTrimmedString(request && request.status);
  if (!notesOnly && VERIFICATION_STATUSES.indexOf(status) === -1) {
    throw new Error('Invalid verification status.');
  }
  if (notesOnly && !reviewNotes) {
    throw new Error('Review notes are required to save notes.');
  }
  if (!notesOnly && (status === 'VERIFIED' || status === 'REJECTED') && (!authorized || !reviewer)) {
    throw new Error('Only an authorized human reviewer may set VERIFIED or REJECTED.');
  }
  if (!notesOnly && reviewer && reviewQueue.isImpersonatingReviewer(reviewer) && (status === 'VERIFIED' || status === 'REJECTED')) {
    throw new Error('Automated agents may not impersonate human reviewers.');
  }
  if (!notesOnly && candidate.isDemo && status === 'VERIFIED') {
    throw new Error('Synthetic demonstration records cannot be marked VERIFIED as commercial suppliers.');
  }
  if (!notesOnly && candidate.dataOrigin === 'TEST_FIXTURE_NOT_REAL_RESEARCH' && status === 'VERIFIED') {
    throw new Error('Test fixture records cannot be marked VERIFIED as commercial suppliers.');
  }
  if (!notesOnly && (status === 'VERIFIED' || status === 'REJECTED') && request.confirmAction !== true) {
    throw new Error('Explicit confirmation is required before approval or rejection.');
  }
  if (!notesOnly && status === 'VERIFIED' && request.sourceEvidenceReviewed !== true) {
    throw new Error('Source evidence must be acknowledged before approval.');
  }
  if (!notesOnly && status === 'REJECTED' && !reviewNotes) {
    throw new Error('Review notes are required for rejection.');
  }
  if (reviewAction === 'REQUEST_ADDITIONAL_RESEARCH') {
    status = 'REVIEW_REQUIRED';
    candidate.verificationStatus = 'REVIEW_REQUIRED';
  }
  if (!notesOnly) {
    candidate.verificationStatus = status;
    candidate.lastVerificationTimestamp = nowIso();
    candidate.internalResearchNotes = (candidate.internalResearchNotes || '') +
      ' Human review by ' + (reviewer || 'unknown') + ' set status ' + status + '.';
  } else {
    candidate.internalResearchNotes = (candidate.internalResearchNotes || '') +
      ' Human review by ' + (reviewer || 'unknown') + ' saved notes.';
  }
  const reviewedAt = nowIso();
  store.reviews.push({
    candidateId: candidateId,
    status: candidate.verificationStatus,
    reviewer: reviewer,
    reviewedAt: reviewedAt,
    authorizedHumanReviewer: authorized,
    reviewNotes: reviewNotes,
    fieldsApproved: approvedPresentFields(candidate, request && request.fieldsApproved),
    sourceEvidenceReviewed: request && request.sourceEvidenceReviewed === true,
    reviewAction: reviewAction || status,
    submissionId: submissionId || null,
  });
  saveStore(storeDir, store);
  return candidate;
}

function checkDuration(startedAt, limits) {
  if (Date.now() - startedAt > limits.maxDurationMs) {
    const error = new Error('Maximum execution duration exceeded.');
    error.code = 'COST_LIMIT_DURATION';
    throw error;
  }
}

function runSupplierDiscovery(rawInput, options) {
  const opts = options || {};
  const clock = opts.clock;
  const startedAt = Date.now();
  const startedIso = nowIso(clock);
  const executionId = createExecutionId(clock);
  const stages = [];

  const validation = validateInput(rawInput);
  stages.push({ stage: 1, name: 'Validate input', ok: validation.ok, errors: validation.errors });
  if (!validation.ok) {
    return {
      ok: false,
      executionId: executionId,
      status: 'failed',
      errorType: 'INPUT_VALIDATION',
      errors: validation.errors,
      stages: stages,
      candidates: [],
      summary: {
        executionId: executionId,
        status: 'failed',
        errorType: 'INPUT_VALIDATION',
        errors: validation.errors,
      },
    };
  }

  stages.push({ stage: 2, name: 'Generate execution ID', ok: true, executionId: executionId });
  const limits = initializeLimits(validation.value);
  if (validation.value.maxCandidates > limits.maxCandidates) {
    validation.value.maxCandidates = limits.maxCandidates;
  }
  stages.push({ stage: 3, name: 'Initialize execution limits', ok: true, limits: limits });

  try {
    checkDuration(startedAt, limits);
    const discovery = discoverCandidates(validation.value, limits, clock);
    stages.push({
      stage: 4,
      name: 'Discover supplier candidates',
      ok: !discovery.blocked,
      mode: discovery.mode,
      discovered: discovery.candidates.length,
      fallbackReason: discovery.fallbackReason,
    });
    if (discovery.blocked) {
      return {
        ok: false,
        executionId: executionId,
        status: 'failed',
        errorType: discovery.errorCode || 'RESEARCH_PROVIDER_UNAVAILABLE',
        errors: [discovery.fallbackReason],
        stages: stages,
        candidates: [],
        summary: {
          executionId: executionId,
          status: 'failed',
          errorType: discovery.errorCode || 'RESEARCH_PROVIDER_UNAVAILABLE',
          errors: [discovery.fallbackReason],
          paidApiCalls: 0,
          externalCommunications: false,
        },
      };
    }

    if (limits.researchRequestsUsed > limits.maxResearchRequests) {
      const error = new Error('Maximum research requests exceeded.');
      error.code = 'COST_LIMIT_RESEARCH';
      throw error;
    }

    const providerLimits = PROVIDER_LIMITS[validation.value.providerId] || PROVIDER_LIMITS.demonstration;
    if (limits.researchRequestsUsed > providerLimits.maxRequestsPerRun && providerLimits.maxRequestsPerRun >= 0) {
      if (validation.value.providerId !== 'demonstration' && validation.value.providerId !== 'test_fixture') {
        const error = new Error('Provider request limit prevents live calls until founder approval.');
        error.code = 'COST_LIMIT_RESEARCH';
        throw error;
      }
    }
    if (opts.storeDir) {
      const existingStore = loadStore(opts.storeDir);
      const today = startedIso.slice(0, 10);
      const usedToday = (existingStore.usageLedger || []).filter(function (entry) {
        return entry.providerId === validation.value.providerId && String(entry.recordedAt || '').slice(0, 10) === today;
      }).reduce(function (sum, entry) { return sum + (entry.requestCount || 0); }, 0);
      if (usedToday + limits.researchRequestsUsed > providerLimits.dailyRequestBudget) {
        const error = new Error('Daily request budget exceeded for provider ' + validation.value.providerId + '.');
        error.code = 'DAILY_BUDGET_EXCEEDED';
        throw error;
      }
    }

    let extracted = discovery.candidates.map(function (raw) {
      return extractBusinessInformation(raw, discovery.discoveredAt, discovery.providerId);
    });
    stages.push({ stage: 5, name: 'Extract business information', ok: true, count: extracted.length });

    let normalized = extracted.map(function (record) {
      return normalizeSupplierRecord(record, validation.value);
    });
    stages.push({ stage: 6, name: 'Normalize supplier records', ok: true, count: normalized.length });

    const originFiltered = [];
    const outOfRadius = [];
    normalized.forEach(function (record) {
      const categoryOk = validation.value.supplierCategory === 'all' ||
        record.productCategories.indexOf(validation.value.supplierCategory) !== -1;
      const radiusOk = record.distanceMiles === null || record.distanceMiles <= validation.value.searchRadiusMiles;
      if (categoryOk && radiusOk) originFiltered.push(record);
      else if (!radiusOk) outOfRadius.push(record.candidateId);
    });

    let deduped = identifyDuplicates(originFiltered);
    stages.push({
      stage: 7,
      name: 'Identify potential duplicates',
      ok: true,
      duplicates: deduped.filter(function (item) { return item.duplicateStatus === 'DUPLICATE'; }).length,
      branches: deduped.filter(function (item) { return item.duplicateStatus === 'BRANCH'; }).length,
    });

    const sourceResults = deduped.map(function (record) {
      const check = validateSourceReferences(record);
      applyAutomatedVerification(record, check);
      return { candidateId: record.candidateId, ok: check.ok, issues: check.issues };
    });
    stages.push({
      stage: 8,
      name: 'Validate source references',
      ok: sourceResults.every(function (item) { return item.ok; }),
      results: sourceResults,
    });

    deduped = deduped.map(function (record) {
      const scored = calculatePriorityScore(record, validation.value);
      record.researchPriorityScore = scored.total;
      record.scoreBreakdown = scored.breakdown;
      const qualityScore = quality.calculateDataQualityScore(record);
      record.dataQualityScore = qualityScore.total;
      record.dataQualityBreakdown = qualityScore.breakdown;
      return record;
    }).sort(function (a, b) {
      return (b.researchPriorityScore || 0) - (a.researchPriorityScore || 0);
    });
    stages.push({ stage: 9, name: 'Calculate research priority scores', ok: true });
    stages.push({ stage: '9b', name: 'Geographic validation and data quality assessment', ok: true });

    if (deduped.length > limits.maxCandidates) {
      deduped = deduped.slice(0, limits.maxCandidates);
    }

    checkDuration(startedAt, limits);

    const finishedIso = nowIso(clock);
    const summary = {
      project: 'PartIntel',
      workflow: AGENT_NAME,
      schemaVersion: SCHEMA_VERSION,
      executionId: executionId,
      status: 'success',
      researchMode: discovery.mode,
      providerId: discovery.providerId || validation.value.providerId,
      demonstrationMode: discovery.mode === 'demonstration',
      fallbackReason: discovery.fallbackReason,
      liveResearchExecuted: discovery.providerId === 'osm_extract',
      founderApprovalRequiredForLiveResearch: discovery.providerId !== 'osm_extract',
      startedAt: startedIso,
      finishedAt: finishedIso,
      inputs: validation.value,
      limits: {
        maxCandidates: limits.maxCandidates,
        maxResearchRequests: limits.maxResearchRequests,
        maxAiRequests: limits.maxAiRequests,
        maxDurationMs: limits.maxDurationMs,
        maxEstimatedCostUsd: limits.maxEstimatedCostUsd,
      },
      usage: {
        researchRequestsUsed: limits.researchRequestsUsed,
        aiRequestsUsed: 0,
        estimatedCostUsd: 0,
        actualCostUsd: 0,
        unknownCosts: discovery.providerId === 'osm_extract'
          ? ['OSM extract and optional Census geocoding are $0.00. No paid APIs were called.']
          : ['No paid APIs were called. Live provider costs remain unknown because live requests are disabled.'],
        dailyRequestBudget: (PROVIDER_LIMITS[validation.value.providerId] || PROVIDER_LIMITS.demonstration).dailyRequestBudget,
        founderSpendingAuthorizedUsd: validation.value.founderSpendingAuthorizedUsd,
        providerTimeoutMs: (PROVIDER_LIMITS[validation.value.providerId] || PROVIDER_LIMITS.demonstration).timeoutMs,
        boundedRetries: 2,
      },
      counts: {
        discovered: discovery.candidates.length,
        retained: deduped.length,
        duplicates: deduped.filter(function (item) { return item.duplicateStatus === 'DUPLICATE'; }).length,
        branches: deduped.filter(function (item) { return item.duplicateStatus === 'BRANCH'; }).length,
        reviewRequired: deduped.filter(function (item) { return item.verificationStatus === 'REVIEW_REQUIRED'; }).length,
        outOfRadius: outOfRadius.length,
      },
      scoringWeights: SCORING_WEIGHTS,
      scoringDisclaimer: 'Scores rank research priority only. They are not supplier quality or reliability ratings.',
      humanApprovalRequiredForVerified: true,
      externalCommunications: discovery.externalCommunications === true,
      productionDatabaseWrites: false,
      paidAiApis: false,
      recurringSchedule: false,
      outOfRadiusCandidateIds: outOfRadius,
      notice: discovery.providerId === 'test_fixture'
        ? 'Test fixture records are not real supplier research.'
        : discovery.providerId === 'osm_extract'
          ? 'OSM extract candidates are source-reported and unverified. Discovery is not partnership. © OpenStreetMap contributors (ODbL).'
          : 'Demonstration records are synthetic fixtures and are not real supplier research.',
      dataQualityWeights: quality.DATA_QUALITY_WEIGHTS,
    };

    let storage = null;
    if (opts.persist) {
      storage = persistRun(opts, { summary: summary, candidates: deduped });
      stages.push({ stage: 10, name: 'Store results locally', ok: true, storage: storage });
    } else {
      stages.push({ stage: 10, name: 'Store results locally', ok: true, skipped: true });
    }

    const report = {
      summary: summary,
      candidates: deduped,
      csv: toCsv(deduped),
    };
    stages.push({ stage: 11, name: 'Generate structured reports', ok: true });
    stages.push({ stage: 12, name: 'Return execution summary', ok: true });

    return {
      ok: true,
      executionId: executionId,
      status: 'success',
      stages: stages,
      summary: summary,
      candidates: deduped,
      report: report,
      storage: storage,
      csv: report.csv,
    };
  } catch (err) {
    return {
      ok: false,
      executionId: executionId,
      status: 'failed',
      errorType: err.code || 'EXECUTION_ERROR',
      errors: [err.message],
      stages: stages,
      candidates: [],
      summary: {
        executionId: executionId,
        status: 'failed',
        errorType: err.code || 'EXECUTION_ERROR',
        errors: [err.message],
      },
    };
  }
}

const api = {
  SCHEMA_VERSION: SCHEMA_VERSION,
  AGENT_NAME: AGENT_NAME,
  CATEGORIES: CATEGORIES,
  DEFAULTS: DEFAULTS,
  HARD_LIMITS: HARD_LIMITS,
  PROVIDER_LIMITS: PROVIDER_LIMITS,
  SCORING_WEIGHTS: SCORING_WEIGHTS,
  boundedRetry: retry.boundedRetry,
  DEMO_CATALOG: DEMO_CATALOG,
  validateInput: validateInput,
  initializeLimits: initializeLimits,
  normalizeCompanyName: normalizeCompanyName,
  extractDomain: extractDomain,
  normalizeSupplierRecord: normalizeSupplierRecord,
  identifyDuplicates: identifyDuplicates,
  classifyRelationship: classifyRelationship,
  validateSourceReferences: validateSourceReferences,
  calculatePriorityScore: calculatePriorityScore,
  toCsv: toCsv,
  loadStore: loadStore,
  applyHumanReview: applyHumanReview,
  runSupplierDiscovery: runSupplierDiscovery,
  emptySupplierRecord: emptySupplierRecord,
  haversineMiles: haversineMiles,
  calculateDataQualityScore: quality.calculateDataQualityScore,
  validateGeography: geo.validateGeography,
  createProvider: registry.createProvider,
  listProviders: registry.listProviders,
  getLicensingPolicy: licensing.getLicensingPolicy,
  listQueue: reviewQueue.listQueue,
  partitionStore: reviewQueue.partitionStore,
  exportApproved: reviewQueue.exportApproved,
  detectFieldConflicts: provenance.detectFieldConflicts,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}

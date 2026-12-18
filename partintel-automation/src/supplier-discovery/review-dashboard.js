'use strict';

/**
 * Presentation and query helpers for Supplier Review Dashboard 2.0.
 * These helpers format existing staging records. They do not change verification status.
 */

const CATEGORY_LABELS = {
  industrial_bearings: 'Industrial bearings',
  electric_motors: 'Electric motors',
  mechanical_power_transmission: 'Mechanical power transmission',
  hydraulics: 'Hydraulics',
  pneumatics: 'Pneumatics',
  industrial_electrical: 'Industrial electrical',
  general_mro: 'General MRO',
};

const SORT_KEYS = ['companyName', 'dataQualityScore', 'researchPriorityScore', 'discoveryTimestamp', 'verificationStatus'];
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 25;
const SOURCE_STALE_MS = 365 * 24 * 60 * 60 * 1000;

function asText(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function isMissing(value) {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string' && value.trim() === '') return true;
  if (Array.isArray(value) && value.length === 0) return true;
  return false;
}

function displayValue(value) {
  if (isMissing(value)) return 'Not available';
  if (Array.isArray(value)) return value.map(categoryLabel).join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function categoryLabel(value) {
  const key = asText(value);
  return CATEGORY_LABELS[key] || key || 'Not available';
}

function formatCategories(categories) {
  if (!Array.isArray(categories) || !categories.length) return 'Not available';
  return categories.map(categoryLabel).join(', ');
}

function formatLocation(candidate) {
  const city = asText(candidate && candidate.city);
  const state = asText(candidate && candidate.state);
  if (city && state) return city + ', ' + state;
  if (city) return city;
  if (state) return state;
  return 'Not available';
}

function formatDate(value) {
  if (isMissing(value)) return 'Not available';
  const date = new Date(value);
  if (isNaN(date.getTime())) return String(value);
  return date.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
}

function formatNumber(value, suffix) {
  if (value === null || value === undefined || value === '') return 'Not available';
  const number = Number(value);
  if (isNaN(number)) return String(value);
  return suffix ? String(number) + suffix : String(number);
}

function isDemoRecord(candidate) {
  return Boolean(candidate && (candidate.isDemo === true || candidate.dataOrigin === 'SYNTHETIC_DEMONSTRATION'));
}

function isPendingReview(candidate) {
  const status = candidate && candidate.verificationStatus;
  return status !== 'VERIFIED' && status !== 'REJECTED';
}

function hasMissingInformation(candidate) {
  if (!candidate) return false;
  if (isMissing(candidate.website)) return true;
  if (isMissing(candidate.streetAddress)) return true;
  if (isMissing(candidate.publicBusinessPhone) && isMissing(candidate.publicBusinessEmail)) return true;
  return false;
}

function originLabel(candidate) {
  if (isDemoRecord(candidate)) return 'DEMONSTRATION';
  if (candidate && candidate.dataOrigin === 'TEST_FIXTURE_NOT_REAL_RESEARCH') return 'TEST FIXTURE';
  return 'REAL SUPPLIER';
}

function statusLabel(candidate) {
  if (isDemoRecord(candidate)) return 'DEMONSTRATION';
  return (candidate && candidate.verificationStatus) || 'UNVERIFIED';
}

function relatedBranchInfo(candidate, store) {
  const relatedId = candidate && (candidate.branchOf || candidate.duplicateOf || candidate.similarTo);
  const related = relatedId && store && Array.isArray(store.candidates)
    ? store.candidates.find(function (item) { return item.candidateId === relatedId; })
    : null;
  return {
    duplicateStatus: displayValue(candidate && candidate.duplicateStatus),
    duplicateOf: displayValue(candidate && candidate.duplicateOf),
    branchOf: displayValue(candidate && candidate.branchOf),
    similarTo: displayValue(candidate && candidate.similarTo),
    relatedName: related ? displayValue(related.companyName) : 'Not available',
    relatedId: displayValue(relatedId),
    matchConfidence: formatNumber(candidate && candidate.matchConfidence),
  };
}

function safeUrl(url) {
  const text = asText(url);
  if (!text) return null;
  if (/^https?:\/\//i.test(text)) return text;
  return null;
}

function summarizeCounts(store) {
  const candidates = (store && store.candidates) || [];
  const real = candidates.filter(function (item) { return !isDemoRecord(item); });
  const demo = candidates.filter(isDemoRecord);
  function count(list, predicate) {
    return list.filter(predicate).length;
  }
  return {
    pendingReview: count(real, isPendingReview),
    verifiedSuppliers: count(real, function (item) { return item.verificationStatus === 'VERIFIED'; }),
    rejectedSuppliers: count(real, function (item) { return item.verificationStatus === 'REJECTED'; }),
    duplicateCandidates: count(real, function (item) { return item.duplicateStatus === 'DUPLICATE'; }),
    missingInformation: count(real, hasMissingInformation),
    demonstration: {
      total: demo.length,
      pendingReview: count(demo, isPendingReview),
      verifiedSuppliers: count(demo, function (item) { return item.verificationStatus === 'VERIFIED'; }),
      rejectedSuppliers: count(demo, function (item) { return item.verificationStatus === 'REJECTED'; }),
      duplicateCandidates: count(demo, function (item) { return item.duplicateStatus === 'DUPLICATE'; }),
      missingInformation: count(demo, hasMissingInformation),
    },
    totals: {
      records: candidates.length,
      real: real.length,
      demonstration: demo.length,
    },
  };
}

function matchesFilter(candidate, filter) {
  const query = filter || {};
  if (!query.includeDemo && isDemoRecord(candidate)) return false;
  if (query.demoOnly && !isDemoRecord(candidate)) return false;
  if (query.pendingOnly && !isPendingReview(candidate)) return false;
  if (query.name && asText(candidate.companyName).toLowerCase().indexOf(asText(query.name).toLowerCase()) === -1) return false;
  if (query.city && asText(candidate.city).toLowerCase().indexOf(asText(query.city).toLowerCase()) === -1) return false;
  if (query.category && query.category !== 'all') {
    const categories = candidate.productCategories || [];
    if (categories.indexOf(query.category) === -1) return false;
  }
  if (query.verificationStatus && query.verificationStatus !== 'all' && candidate.verificationStatus !== query.verificationStatus) return false;
  if (query.dataOrigin && query.dataOrigin !== 'all' && candidate.dataOrigin !== query.dataOrigin) return false;
  if (query.duplicateStatus && query.duplicateStatus !== 'all' && candidate.duplicateStatus !== query.duplicateStatus) return false;
  if (query.minQuality !== null && query.minQuality !== undefined && query.minQuality !== '') {
    const min = Number(query.minQuality);
    if (!isNaN(min) && Number(candidate.dataQualityScore || 0) < min) return false;
  }
  return true;
}

function compareValues(a, b, direction) {
  if (a === b) return 0;
  if (a === null || a === undefined || a === '') return 1;
  if (b === null || b === undefined || b === '') return -1;
  if (a < b) return direction === 'desc' ? 1 : -1;
  return direction === 'desc' ? -1 : 1;
}

function sortCandidates(candidates, sortBy, sortDir) {
  const key = SORT_KEYS.indexOf(sortBy) === -1 ? 'companyName' : sortBy;
  const direction = sortDir === 'desc' ? 'desc' : 'asc';
  return candidates.slice().sort(function (left, right) {
    const primary = compareValues(left[key], right[key], direction);
    if (primary !== 0) return primary;
    return compareValues(left.candidateId, right.candidateId, 'asc');
  });
}

function paginate(candidates, page, pageSize) {
  const size = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(pageSize) || DEFAULT_PAGE_SIZE));
  const total = candidates.length;
  const totalPages = Math.max(1, Math.ceil(total / size) || 1);
  const current = Math.min(totalPages, Math.max(1, Number(page) || 1));
  const start = (current - 1) * size;
  return {
    page: current,
    pageSize: size,
    total: total,
    totalPages: totalPages,
    items: candidates.slice(start, start + size),
  };
}

function defaultFilter() {
  return {
    includeDemo: false,
    demoOnly: false,
    pendingOnly: true,
    name: '',
    city: '',
    category: 'all',
    verificationStatus: 'all',
    dataOrigin: 'all',
    duplicateStatus: 'all',
    minQuality: '',
    sortBy: 'researchPriorityScore',
    sortDir: 'desc',
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
  };
}

function parseFilter(query) {
  const defaults = defaultFilter();
  const source = query || {};
  return {
    includeDemo: source.includeDemo === true || source.includeDemo === 'true' || source.includeDemo === '1',
    demoOnly: source.demoOnly === true || source.demoOnly === 'true' || source.demoOnly === '1',
    pendingOnly: source.pendingOnly === undefined ? defaults.pendingOnly : !(source.pendingOnly === false || source.pendingOnly === 'false' || source.pendingOnly === '0'),
    name: asText(source.name),
    city: asText(source.city),
    category: asText(source.category) || 'all',
    verificationStatus: asText(source.verificationStatus) || 'all',
    dataOrigin: asText(source.dataOrigin) || 'all',
    duplicateStatus: asText(source.duplicateStatus) || 'all',
    minQuality: source.minQuality === undefined || source.minQuality === null ? '' : source.minQuality,
    sortBy: asText(source.sortBy) || defaults.sortBy,
    sortDir: asText(source.sortDir) === 'asc' ? 'asc' : (asText(source.sortDir) === 'desc' ? 'desc' : defaults.sortDir),
    page: Number(source.page) || 1,
    pageSize: Number(source.pageSize) || DEFAULT_PAGE_SIZE,
  };
}

function tableRow(candidate) {
  return {
    candidateId: candidate.candidateId,
    companyName: displayValue(candidate.companyName),
    location: formatLocation(candidate),
    productCategory: formatCategories(candidate.productCategories),
    dataQualityScore: candidate.dataQualityScore,
    dataQualityLabel: candidate.dataQualityScore === null || candidate.dataQualityScore === undefined
      ? 'Not available'
      : String(candidate.dataQualityScore),
    verificationStatus: candidate.verificationStatus || 'UNVERIFIED',
    statusLabel: statusLabel(candidate),
    originLabel: originLabel(candidate),
    isDemo: isDemoRecord(candidate),
    researchPriorityScore: candidate.researchPriorityScore,
    duplicateStatus: displayValue(candidate.duplicateStatus),
    lastUpdated: formatDate(candidate.lastVerificationTimestamp || candidate.discoveryTimestamp),
    missingInformation: hasMissingInformation(candidate),
    pendingReview: isPendingReview(candidate),
  };
}

function queryDashboard(store, query) {
  const filter = parseFilter(query);
  const filtered = ((store && store.candidates) || []).filter(function (candidate) {
    return matchesFilter(candidate, filter);
  });
  const sorted = sortCandidates(filtered, filter.sortBy, filter.sortDir);
  const page = paginate(sorted, filter.page, filter.pageSize);
  return {
    counts: summarizeCounts(store),
    filter: filter,
    page: page.page,
    pageSize: page.pageSize,
    total: page.total,
    totalPages: page.totalPages,
    rows: page.items.map(tableRow),
    candidateIds: sorted.map(function (item) { return item.candidateId; }),
  };
}

function sourceIsStale(references, nowMs) {
  const refs = references || [];
  if (!refs.length) return true;
  const now = nowMs || Date.now();
  return refs.every(function (item) {
    const time = Date.parse(item && item.retrievedAt);
    return isNaN(time) || (now - time) > SOURCE_STALE_MS;
  });
}

function buildChecklist(candidate, nowMs) {
  const items = [];
  function add(code, label, flagged) {
    items.push({ code: code, label: label, flagged: Boolean(flagged) });
  }
  add('missing_website', 'Missing website', isMissing(candidate.website));
  add('missing_address', 'Missing business address', isMissing(candidate.streetAddress));
  add('missing_contact', 'Missing contact information', isMissing(candidate.publicBusinessPhone) && isMissing(candidate.publicBusinessEmail));
  add('duplicate_candidate', 'Duplicate candidate', candidate.duplicateStatus === 'DUPLICATE');
  add('conflicting_fields', 'Conflicting fields', (candidate.fieldConflicts || []).length > 0);
  add('unverified_categories', 'Unverified product categories', (candidate.productCategories || []).length > 0 && candidate.verificationStatus !== 'VERIFIED');
  add('outdated_source', 'Outdated source information', sourceIsStale(candidate.sourceReferences, nowMs));
  add('missing_city', 'Missing city', isMissing(candidate.city));
  return items;
}

function overviewSection(candidate) {
  return {
    companyName: displayValue(candidate.companyName),
    website: displayValue(candidate.website),
    websiteUrl: safeUrl(candidate.website) || '',
    streetAddress: displayValue(candidate.streetAddress),
    city: displayValue(candidate.city),
    state: displayValue(candidate.state),
    postalCode: displayValue(candidate.postalCode),
    publicBusinessPhone: displayValue(candidate.publicBusinessPhone),
    publicBusinessEmail: displayValue(candidate.publicBusinessEmail),
    productCategories: formatCategories(candidate.productCategories),
    supplierSpecialization: displayValue(candidate.supplierSpecialization),
  };
}

function metadataSection(candidate, store) {
  return {
    candidateId: displayValue(candidate.candidateId),
    sourceProvider: displayValue(candidate.providerId),
    discoveryTimestamp: formatDate(candidate.discoveryTimestamp),
    lastVerificationTimestamp: formatDate(candidate.lastVerificationTimestamp),
    distanceFromCleveland: candidate.distanceMiles === null || candidate.distanceMiles === undefined
      ? 'Not available'
      : String(candidate.distanceMiles) + ' miles (straight-line)',
    geographicValidationStatus: displayValue(candidate.geographicValidationStatus),
    researchPriorityScore: formatNumber(candidate.researchPriorityScore),
    dataQualityScore: formatNumber(candidate.dataQualityScore),
    dataQualityNote: 'Data-quality score measures record completeness, not supplier reliability.',
    duplicateStatus: displayValue(candidate.duplicateStatus),
    relatedBranch: relatedBranchInfo(candidate, store),
    dataOrigin: displayValue(candidate.dataOrigin),
    originLabel: originLabel(candidate),
  };
}

function sourceCards(candidate) {
  return (candidate.sourceReferences || []).map(function (source) {
    return {
      title: displayValue(source.title),
      provider: displayValue(source.sourceType || candidate.providerId),
      url: safeUrl(source.url) || '',
      urlLabel: safeUrl(source.url) ? source.url : 'Not available',
      retrievedAt: formatDate(source.retrievedAt),
      fieldsSupported: Array.isArray(source.fieldsSupported) && source.fieldsSupported.length
        ? source.fieldsSupported.join(', ')
        : 'Not available',
      notes: displayValue(source.notes),
    };
  });
}

function provenanceRows(candidate) {
  const conflicts = {};
  (candidate.fieldConflicts || []).forEach(function (item) {
    if (item && item.fieldName) conflicts[item.fieldName] = true;
  });
  const rows = (candidate.fieldProvenance || []).map(function (item) {
    const missing = isMissing(item.fieldValue);
    return {
      fieldName: displayValue(item.fieldName),
      currentValue: displayValue(item.fieldValue),
      source: displayValue(item.sourceIdentifier),
      sourceUrl: safeUrl(item.sourceUrl) || '',
      verificationStatus: displayValue(item.verificationStatus),
      missing: missing,
      conflicting: Boolean(conflicts[item.fieldName] || item.verificationStatus === 'CONFLICTING'),
      approvable: !missing,
    };
  });
  if (!rows.length) {
    ['companyName', 'website', 'streetAddress', 'city', 'state', 'postalCode', 'publicBusinessPhone', 'publicBusinessEmail'].forEach(function (fieldName) {
      rows.push({
        fieldName: fieldName,
        currentValue: displayValue(candidate[fieldName]),
        source: 'Not available',
        sourceUrl: null,
        verificationStatus: isMissing(candidate[fieldName]) ? 'UNKNOWN' : 'SOURCE_REPORTED',
        missing: isMissing(candidate[fieldName]),
        conflicting: Boolean(conflicts[fieldName]),
        approvable: !isMissing(candidate[fieldName]),
      });
    });
  }
  return rows;
}

function historyRows(store, candidateId) {
  return ((store && store.reviews) || []).filter(function (item) {
    return item.candidateId === candidateId;
  }).map(function (item) {
    return {
      reviewer: displayValue(item.reviewer),
      reviewAction: displayValue(item.reviewAction || item.status),
      reviewedAt: formatDate(item.reviewedAt),
      reviewNotes: displayValue(item.reviewNotes),
      fieldsApproved: Array.isArray(item.fieldsApproved) && item.fieldsApproved.length
        ? item.fieldsApproved.join(', ')
        : 'Not available',
      status: displayValue(item.status),
    };
  });
}

function presentCandidate(store, candidateId) {
  const candidate = ((store && store.candidates) || []).find(function (item) {
    return item.candidateId === candidateId;
  });
  if (!candidate) return null;
  const checklist = buildChecklist(candidate);
  return {
    candidateId: candidate.candidateId,
    isDemo: isDemoRecord(candidate),
    canCommerciallyVerify: !isDemoRecord(candidate) && candidate.dataOrigin !== 'TEST_FIXTURE_NOT_REAL_RESEARCH',
    verificationStatus: candidate.verificationStatus,
    statusLabel: statusLabel(candidate),
    originLabel: originLabel(candidate),
    overview: overviewSection(candidate),
    metadata: metadataSection(candidate, store),
    sources: sourceCards(candidate),
    provenance: provenanceRows(candidate),
    history: historyRows(store, candidate.candidateId),
    checklist: checklist,
    flaggedCount: checklist.filter(function (item) { return item.flagged; }).length,
    table: tableRow(candidate),
    raw: candidate,
  };
}

function neighborIds(ids, currentId) {
  const list = ids || [];
  const index = list.indexOf(currentId);
  return {
    index: index,
    previousId: index > 0 ? list[index - 1] : null,
    nextId: index >= 0 && index < list.length - 1 ? list[index + 1] : null,
    position: index >= 0 ? index + 1 : 0,
    total: list.length,
  };
}

function nextPendingId(store, currentId, query) {
  const filter = parseFilter(Object.assign({}, query || {}, { pendingOnly: true, page: 1, pageSize: MAX_PAGE_SIZE }));
  const result = queryDashboard(store, Object.assign({}, filter, { pendingOnly: true }));
  const ids = result.candidateIds.filter(function (id) {
    const candidate = (store.candidates || []).find(function (item) { return item.candidateId === id; });
    return candidate && isPendingReview(candidate);
  });
  if (!ids.length) return { candidateId: null, ids: ids };
  if (!currentId) return { candidateId: ids[0], ids: ids };
  const index = ids.indexOf(currentId);
  if (index === -1) return { candidateId: ids[0], ids: ids };
  return { candidateId: ids[index + 1] || null, ids: ids };
}

module.exports = {
  CATEGORY_LABELS: CATEGORY_LABELS,
  DEFAULT_PAGE_SIZE: DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE: MAX_PAGE_SIZE,
  displayValue: displayValue,
  formatCategories: formatCategories,
  formatLocation: formatLocation,
  formatDate: formatDate,
  isMissing: isMissing,
  isDemoRecord: isDemoRecord,
  isPendingReview: isPendingReview,
  hasMissingInformation: hasMissingInformation,
  summarizeCounts: summarizeCounts,
  parseFilter: parseFilter,
  defaultFilter: defaultFilter,
  queryDashboard: queryDashboard,
  presentCandidate: presentCandidate,
  buildChecklist: buildChecklist,
  neighborIds: neighborIds,
  nextPendingId: nextPendingId,
  safeUrl: safeUrl,
  tableRow: tableRow,
};

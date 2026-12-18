'use strict';

const FIELD_STATUSES = ['SOURCE_REPORTED', 'CROSS_REFERENCED', 'HUMAN_VERIFIED', 'UNKNOWN', 'CONFLICTING'];

const FACTUAL_FIELDS = [
  'companyName',
  'website',
  'streetAddress',
  'city',
  'state',
  'postalCode',
  'country',
  'publicBusinessPhone',
  'publicBusinessEmail',
  'catalogUrl',
  'latitude',
  'longitude',
];

function fieldEvidence(fieldName, fieldValue, source, retrievedAt) {
  if (fieldValue === undefined || fieldValue === null || fieldValue === '') {
    return {
      fieldName: fieldName,
      fieldValue: null,
      sourceIdentifier: source && source.sourceId ? source.sourceId : null,
      sourceUrl: source && source.url ? source.url : null,
      retrievedAt: retrievedAt || null,
      verificationStatus: 'UNKNOWN',
    };
  }
  return {
    fieldName: fieldName,
    fieldValue: fieldValue,
    sourceIdentifier: source && source.sourceId ? source.sourceId : null,
    sourceUrl: source && source.url ? source.url : null,
    retrievedAt: retrievedAt || (source && source.retrievedAt) || null,
    verificationStatus: 'SOURCE_REPORTED',
  };
}

function buildFieldProvenance(record, source) {
  const retrievedAt = record.discoveryTimestamp || (source && source.retrievedAt) || null;
  return FACTUAL_FIELDS.map(function (field) {
    return fieldEvidence(field, record[field], source, retrievedAt);
  });
}

function comparableFieldValue(fieldName, value) {
  const text = String(value).trim();
  if (fieldName === 'publicBusinessPhone') return text.replace(/\D/g, '').replace(/^1(\d{10})$/, '$1');
  if (fieldName === 'state') {
    const upper = text.toUpperCase();
    return upper === 'OHIO' ? 'OH' : upper;
  }
  if (fieldName === 'country') {
    const upper = text.toUpperCase();
    return upper === 'USA' || upper === 'UNITED STATES' ? 'US' : upper;
  }
  if (fieldName === 'companyName') {
    return text
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\b(incorporated|inc|llc|l l c|corp|corporation|co|company|ltd|limited|plc)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  if (fieldName === 'website') {
    return text.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
  }
  if (fieldName === 'streetAddress') {
    return text.toLowerCase()
      .replace(/\bpkwy\b/g, 'parkway')
      .replace(/\bave\b/g, 'avenue')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return text.toLowerCase();
}

function detectFieldConflicts(existingProvenance, incomingProvenance) {
  const conflicts = [];
  (existingProvenance || []).forEach(function (existing) {
    const incoming = (incomingProvenance || []).find(function (item) {
      return item.fieldName === existing.fieldName;
    });
    if (!incoming) return;
    if (existing.fieldValue === null || incoming.fieldValue === null) return;
    const left = comparableFieldValue(existing.fieldName, existing.fieldValue);
    const right = comparableFieldValue(incoming.fieldName, incoming.fieldValue);
    if (left !== right) {
      conflicts.push({
        fieldName: existing.fieldName,
        values: [existing.fieldValue, incoming.fieldValue],
        sources: [existing.sourceIdentifier, incoming.sourceIdentifier],
        verificationStatus: 'CONFLICTING',
      });
    }
  });
  return conflicts;
}

function markCrossReferenced(provenance) {
  return (provenance || []).map(function (item) {
    if (item.verificationStatus === 'SOURCE_REPORTED') {
      return Object.assign({}, item, { verificationStatus: 'CROSS_REFERENCED' });
    }
    return item;
  });
}

module.exports = {
  FIELD_STATUSES: FIELD_STATUSES,
  FACTUAL_FIELDS: FACTUAL_FIELDS,
  fieldEvidence: fieldEvidence,
  buildFieldProvenance: buildFieldProvenance,
  detectFieldConflicts: detectFieldConflicts,
  comparableFieldValue: comparableFieldValue,
  markCrossReferenced: markCrossReferenced,
};

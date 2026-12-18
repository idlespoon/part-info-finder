'use strict';

const constants = require('./constants');

const POLICIES = {
  SUPPLIER_SUBMITTED: {
    classification: 'SUPPLIER_SUBMITTED',
    commercialExport: true,
    notes: 'Supplier-submitted catalog data may be staged for commercial review after human verification.',
  },
  MANUFACTURER_AUTHORIZED: {
    classification: 'MANUFACTURER_AUTHORIZED',
    commercialExport: true,
    notes: 'Manufacturer-authorized catalogs may be staged for commercial review after human verification.',
  },
  CUSTOMER_PROVIDED: {
    classification: 'CUSTOMER_PROVIDED',
    commercialExport: true,
    notes: 'Customer-provided catalogs remain customer-scoped until human review confirms reuse rights.',
  },
  LICENSED_DATASET: {
    classification: 'LICENSED_DATASET',
    commercialExport: true,
    notes: 'Licensed datasets may be used only within the recorded license terms.',
  },
  SYNTHETIC_DEMONSTRATION: {
    classification: 'SYNTHETIC_DEMONSTRATION',
    commercialExport: false,
    notes: 'Demonstration catalog records cannot be commercially exported or verified as real products.',
  },
  UNKNOWN_RIGHTS: {
    classification: 'UNKNOWN_RIGHTS',
    commercialExport: false,
    notes: 'Unknown-rights catalog data is blocked from commercial export.',
  },
};

function normalizeClassification(value) {
  const text = String(value || '').trim().toUpperCase();
  if (constants.SOURCE_CLASSIFICATIONS.indexOf(text) !== -1) return text;
  return 'UNKNOWN_RIGHTS';
}

function getLicensingPolicy(classification) {
  return POLICIES[normalizeClassification(classification)];
}

function commercialExportAllowed(record) {
  if (!record) return false;
  if (record.isDemo === true) return false;
  const classification = normalizeClassification(record.sourceClassification);
  if (classification === 'UNKNOWN_RIGHTS' || classification === 'SYNTHETIC_DEMONSTRATION') return false;
  return constants.COMMERCIAL_EXPORT_CLASSIFICATIONS.indexOf(classification) !== -1
    && record.verificationStatus === 'VERIFIED';
}

function assertImportClassification(classification) {
  const normalized = normalizeClassification(classification);
  return {
    classification: normalized,
    policy: getLicensingPolicy(normalized),
    commercialExportBlocked: getLicensingPolicy(normalized).commercialExport !== true,
  };
}

module.exports = {
  POLICIES: POLICIES,
  normalizeClassification: normalizeClassification,
  getLicensingPolicy: getLicensingPolicy,
  commercialExportAllowed: commercialExportAllowed,
  assertImportClassification: assertImportClassification,
};

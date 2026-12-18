'use strict';

/**
 * AuthorizedLiveProvider contract.
 * Concrete live adapters must implement these methods and return standardized data.
 * Build 0.1.2 keeps liveRequestsEnabled false until founder approval.
 */

const REQUIRED_METHODS = [
  'searchSuppliers',
  'getSupplierDetails',
  'normalizeProviderResponse',
  'getSourceMetadata',
  'getUsageMetrics',
];

const REQUIRED_METADATA = [
  'providerName',
  'sourceUrl',
  'retrievedAt',
  'fieldsSupported',
  'usageCount',
  'estimatedCostUsd',
  'actualCostUsd',
  'dataUseRestrictions',
  'attributionRequirements',
];

function assertAuthorizedLiveProvider(provider) {
  if (!provider || typeof provider !== 'object') {
    throw new Error('AuthorizedLiveProvider must be an object.');
  }
  REQUIRED_METHODS.forEach(function (method) {
    if (typeof provider[method] !== 'function') {
      throw new Error('AuthorizedLiveProvider missing method: ' + method);
    }
  });
  const metadata = provider.getSourceMetadata();
  REQUIRED_METADATA.forEach(function (field) {
    if (!Object.prototype.hasOwnProperty.call(metadata, field)) {
      throw new Error('AuthorizedLiveProvider metadata missing: ' + field);
    }
  });
  return true;
}

module.exports = {
  REQUIRED_METHODS: REQUIRED_METHODS,
  REQUIRED_METADATA: REQUIRED_METADATA,
  assertAuthorizedLiveProvider: assertAuthorizedLiveProvider,
};

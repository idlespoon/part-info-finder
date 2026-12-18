'use strict';

const PROVIDER_IDS = [
  'demonstration',
  'test_fixture',
  'google_places',
  'osm_overpass',
  'osm_extract',
  'census_geocoder',
];

function createUsageMetrics(providerName) {
  return {
    providerName: providerName,
    requestCount: 0,
    candidateCount: 0,
    estimatedCostUsd: 0,
    actualCostUsd: 0,
    lastError: null,
  };
}

function disabledLiveError(providerName, reason) {
  const error = new Error(providerName + ' live requests are disabled. ' + reason);
  error.code = 'LIVE_REQUESTS_DISABLED';
  return error;
}

function missingCredentialsError(providerName) {
  const error = new Error(providerName + ' credentials are missing.');
  error.code = 'MISSING_CREDENTIALS';
  return error;
}

function paidCallError(providerName) {
  const error = new Error(providerName + ' is a paid provider. Default spending authorization is $0.00.');
  error.code = 'PAID_CALL_PREVENTION';
  return error;
}

function licensingError(providerName, reason) {
  const error = new Error(providerName + ' licensing restriction: ' + reason);
  error.code = 'LICENSING_RESTRICTION';
  return error;
}

function invalidResponseError(providerName, reason) {
  const error = new Error(providerName + ' returned an invalid response: ' + reason);
  error.code = 'INVALID_SOURCE_RESPONSE';
  return error;
}

function assertObject(value, providerName) {
  if (!value || typeof value !== 'object') {
    throw invalidResponseError(providerName, 'response must be an object');
  }
}

module.exports = {
  PROVIDER_IDS: PROVIDER_IDS,
  createUsageMetrics: createUsageMetrics,
  disabledLiveError: disabledLiveError,
  missingCredentialsError: missingCredentialsError,
  paidCallError: paidCallError,
  licensingError: licensingError,
  invalidResponseError: invalidResponseError,
  assertObject: assertObject,
};

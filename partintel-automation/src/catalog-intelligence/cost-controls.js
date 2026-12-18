'use strict';

const constants = require('./constants');

function asNumber(value, fallback) {
  const number = Number(value);
  return isNaN(number) ? fallback : number;
}

function validateLimits(input) {
  const source = input || {};
  const errors = [];
  const limits = {
    maxFilesPerExecution: Math.min(
      constants.HARD_LIMITS.maxFilesPerExecution,
      asNumber(source.maxFilesPerExecution, constants.HARD_LIMITS.maxFilesPerExecution)
    ),
    maxRecordsPerImport: Math.min(
      constants.HARD_LIMITS.maxRecordsPerImport,
      asNumber(source.maxRecordsPerImport, constants.HARD_LIMITS.maxRecordsPerImport)
    ),
    maxFileSizeBytes: Math.min(
      constants.HARD_LIMITS.maxFileSizeBytes,
      asNumber(source.maxFileSizeBytes, constants.HARD_LIMITS.maxFileSizeBytes)
    ),
    maxDurationMs: Math.min(
      constants.HARD_LIMITS.maxDurationMs,
      asNumber(source.maxDurationMs, constants.HARD_LIMITS.maxDurationMs)
    ),
    maxAiRequests: 0,
    maxExternalRequests: 0,
    maxEstimatedCostUsd: 0,
    founderSpendingAuthorizedUsd: 0,
  };

  if (asNumber(source.maxAiRequests, 0) > 0) {
    errors.push('Paid or external AI requests are blocked. Maximum AI requests remain 0 until founder approval.');
  }
  if (asNumber(source.maxExternalRequests, 0) > 0) {
    errors.push('External catalog requests are blocked while spending authorization is $0.00.');
  }
  if (asNumber(source.maxEstimatedCostUsd, 0) > 0 || asNumber(source.founderSpendingAuthorizedUsd, 0) > 0) {
    errors.push('Default external spending authorization is $0.00.');
  }
  if (source.founderAiApproved === true) {
    errors.push('Paid AI APIs remain inactive without a separate founder approval workflow. This build keeps AI requests at 0.');
  }

  return {
    ok: errors.length === 0,
    errors: errors,
    limits: limits,
  };
}

function assertFileAllowed(filePath, byteLength, limits) {
  if (byteLength > limits.maxFileSizeBytes) {
    throw new Error('Catalog file exceeds the maximum file size of ' + limits.maxFileSizeBytes + ' bytes.');
  }
  if (!filePath) throw new Error('Catalog file path is required.');
}

function createUsage(startedAt) {
  return {
    filesProcessed: 0,
    recordsImported: 0,
    aiRequestsUsed: 0,
    externalRequestsUsed: 0,
    estimatedCostUsd: 0,
    actualCostUsd: 0,
    unknownCosts: [],
    founderSpendingAuthorizedUsd: 0,
    startedAt: startedAt,
    finishedAt: null,
    durationMs: 0,
  };
}

module.exports = {
  validateLimits: validateLimits,
  assertFileAllowed: assertFileAllowed,
  createUsage: createUsage,
};

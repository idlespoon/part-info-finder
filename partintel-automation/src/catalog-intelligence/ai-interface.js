'use strict';

/**
 * Provider-independent AI interface.
 * Build 0.1.3 keeps AI requests at 0. Deterministic helpers may suggest
 * candidates, but they are labeled DETERMINISTICALLY_DERIVED and never certify compatibility.
 */

const REQUIRED_SUGGESTION_FIELDS = ['kind', 'confidence', 'rationale', 'valueOrigin'];

function validateSuggestion(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object') {
    return { ok: false, errors: ['AI suggestion must be an object.'] };
  }
  REQUIRED_SUGGESTION_FIELDS.forEach(function (field) {
    if (payload[field] === undefined || payload[field] === null || payload[field] === '') {
      errors.push('Missing suggestion field: ' + field);
    }
  });
  if (payload.valueOrigin && payload.valueOrigin !== 'AI_INFERRED' && payload.valueOrigin !== 'DETERMINISTICALLY_DERIVED') {
    errors.push('Suggestion origin must be AI_INFERRED or DETERMINISTICALLY_DERIVED.');
  }
  if (payload.certifiesCompatibility === true) {
    errors.push('AI and deterministic helpers must not certify compatibility.');
  }
  if (payload.confidence !== undefined) {
    const confidence = Number(payload.confidence);
    if (isNaN(confidence) || confidence < 0 || confidence > 1) {
      errors.push('Suggestion confidence must be between 0 and 1.');
    }
  }
  return { ok: errors.length === 0, errors: errors };
}

function createDisabledProvider() {
  return {
    providerId: 'disabled',
    paid: true,
    interpretDescription: function () {
      return {
        ok: false,
        skipped: true,
        reason: 'AI catalog interpretation is disabled. Maximum AI requests remain 0.',
        valueOrigin: null,
      };
    },
    classifyCategory: function () {
      return {
        ok: false,
        skipped: true,
        reason: 'AI category classification is disabled. Maximum AI requests remain 0.',
      };
    },
    extractSpecifications: function () {
      return {
        ok: false,
        skipped: true,
        reason: 'AI specification extraction is disabled. Maximum AI requests remain 0.',
      };
    },
    suggestMatches: function () {
      return {
        ok: false,
        skipped: true,
        suggestions: [],
        reason: 'AI match suggestions are disabled. Maximum AI requests remain 0.',
      };
    },
  };
}

function requestAi(options) {
  const opts = options || {};
  if (opts.founderAiApproved === true || Number(opts.maxAiRequests || 0) > 0) {
    const error = new Error('Paid AI APIs are not activated in Build 0.1.3.');
    error.code = 'AI_BLOCKED';
    throw error;
  }
  return createDisabledProvider();
}

module.exports = {
  validateSuggestion: validateSuggestion,
  createDisabledProvider: createDisabledProvider,
  requestAi: requestAi,
};

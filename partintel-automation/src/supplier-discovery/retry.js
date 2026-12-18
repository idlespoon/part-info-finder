'use strict';

const NON_RETRYABLE = [
  'MISSING_CREDENTIALS',
  'PAID_CALL_PREVENTION',
  'LICENSING_RESTRICTION',
  'LIVE_REQUESTS_DISABLED',
  'AUTH_FAILURE',
  'INVALID_SOURCE_RESPONSE',
  'COST_LIMIT_RESEARCH',
  'COST_LIMIT_DURATION',
  'DAILY_BUDGET_EXCEEDED',
];

function isRetryable(error) {
  if (!error) return false;
  if (NON_RETRYABLE.indexOf(error.code) !== -1) return false;
  return error.code === 'RATE_LIMIT' || error.code === 'NETWORK_TIMEOUT' || error.code === 'TEMPORARY_PROVIDER_ERROR';
}

function boundedRetry(operation, options) {
  const maxAttempts = (options && options.maxAttempts) || 2;
  const attempts = [];
  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const result = operation(attempt);
      attempts.push({ attempt: attempt, ok: true });
      return { ok: true, result: result, attempts: attempts };
    } catch (err) {
      lastError = err;
      attempts.push({ attempt: attempt, ok: false, code: err.code || 'EXECUTION_ERROR', message: err.message });
      if (!isRetryable(err) || attempt === maxAttempts) {
        return { ok: false, error: lastError, attempts: attempts };
      }
    }
  }
  return { ok: false, error: lastError, attempts: attempts };
}

module.exports = {
  NON_RETRYABLE: NON_RETRYABLE,
  isRetryable: isRetryable,
  boundedRetry: boundedRetry,
};

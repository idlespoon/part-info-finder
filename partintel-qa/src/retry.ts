import { DEFAULT_LIMITS, type ExecutionLimits, type LimitState } from './limits';

export function isRetryableError(message: string): boolean {
  return /rate limit|HTTP 429|HTTP 502|HTTP 503|HTTP 504|timed out|ECONNRESET|ETIMEDOUT|temporarily unavailable/i.test(
    message
  );
}

export function withBoundedRetry<T>(
  operation: () => T,
  state: LimitState,
  limits: ExecutionLimits = DEFAULT_LIMITS,
  sleeper: (ms: number) => void = () => undefined
): T {
  let lastError: unknown;
  for (let attempt = 1; attempt <= limits.maxRetries; attempt += 1) {
    try {
      return operation();
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      if (attempt >= limits.maxRetries || !isRetryableError(message)) {
        throw error;
      }
      state.retries += 1;
      sleeper(limits.retryBackoffMs * attempt);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

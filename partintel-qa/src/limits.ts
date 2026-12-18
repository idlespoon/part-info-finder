export interface ExecutionLimits {
  maxRunsPerPoll: number;
  maxFailedLogs: number;
  maxLogChars: number;
  maxApiCallsPerRun: number;
  maxRetries: number;
  retryBackoffMs: number;
  paidAiEnabled: false;
  cursorCloudAgentsEnabled: false;
  maxEstimatedCostUsd: 0;
}

export const DEFAULT_LIMITS: ExecutionLimits = {
  maxRunsPerPoll: 20,
  maxFailedLogs: 10,
  maxLogChars: 20000,
  maxApiCallsPerRun: 40,
  maxRetries: 3,
  retryBackoffMs: 250,
  paidAiEnabled: false,
  cursorCloudAgentsEnabled: false,
  maxEstimatedCostUsd: 0,
};

export interface LimitState {
  apiCalls: number;
  retries: number;
  logsFetched: number;
}

export function createLimitState(): LimitState {
  return { apiCalls: 0, retries: 0, logsFetched: 0 };
}

export function assertPaidAutomationDisabled(limits: ExecutionLimits = DEFAULT_LIMITS): void {
  if (limits.paidAiEnabled || limits.cursorCloudAgentsEnabled || limits.maxEstimatedCostUsd !== 0) {
    throw new Error('Paid AI and Cursor Cloud Agents stay disabled until the founder approves spend.');
  }
}

export function canMakeApiCall(state: LimitState, limits: ExecutionLimits = DEFAULT_LIMITS): boolean {
  return state.apiCalls < limits.maxApiCallsPerRun;
}

export function canFetchLog(state: LimitState, limits: ExecutionLimits = DEFAULT_LIMITS): boolean {
  return state.logsFetched < limits.maxFailedLogs && canMakeApiCall(state, limits);
}

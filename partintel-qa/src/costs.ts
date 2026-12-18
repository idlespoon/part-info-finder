import { DEFAULT_LIMITS, type ExecutionLimits } from './limits';

export interface CostLedgerEntry {
  at: string;
  service: 'github-api' | 'local-n8n' | 'paid-ai' | 'cursor-cloud-agent';
  units: number;
  estimatedCostUsd: number;
  notes: string;
}

export interface CostLedger {
  generatedAt: string;
  founderSpendingAuthorizedUsd: 0;
  paidAiEnabled: false;
  cursorCloudAgentsEnabled: false;
  estimatedCostUsd: number;
  actualCostUsd: number;
  entries: CostLedgerEntry[];
}

export function createCostLedger(limits: ExecutionLimits = DEFAULT_LIMITS): CostLedger {
  return {
    generatedAt: new Date().toISOString(),
    founderSpendingAuthorizedUsd: 0,
    paidAiEnabled: limits.paidAiEnabled,
    cursorCloudAgentsEnabled: limits.cursorCloudAgentsEnabled,
    estimatedCostUsd: 0,
    actualCostUsd: 0,
    entries: [],
  };
}

export function recordGithubApiUsage(ledger: CostLedger, units: number): CostLedger {
  ledger.entries.push({
    at: new Date().toISOString(),
    service: 'github-api',
    units,
    estimatedCostUsd: 0,
    notes: 'GitHub REST / gh read-only calls. No paid GitHub Actions minutes are incurred by local monitoring.',
  });
  ledger.estimatedCostUsd = ledger.entries.reduce((sum, entry) => sum + entry.estimatedCostUsd, 0);
  return ledger;
}

export function assertWithinCostCap(ledger: CostLedger, limits: ExecutionLimits = DEFAULT_LIMITS): void {
  if (ledger.estimatedCostUsd > limits.maxEstimatedCostUsd || ledger.paidAiEnabled || ledger.cursorCloudAgentsEnabled) {
    throw new Error('Cost cap exceeded or paid automation was requested without founder approval.');
  }
}

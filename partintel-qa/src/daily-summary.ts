import { pendingApprovals, type ApprovalQueue } from './approval-queue';
import type { CostLedger } from './costs';
import type { MonitorReport } from './monitor';

export interface DailyFounderSummary {
  generatedAt: string;
  date: string;
  milestone: '0.2.3';
  aiUsed: false;
  productionCodeModified: false;
  autoMerge: false;
  autoDeploy: false;
  runsInspected: number;
  failedRuns: number;
  successfulRuns: number;
  duplicateIssues: number;
  pendingApprovals: number;
  estimatedCostUsd: number;
  founderSpendingAuthorizedUsd: 0;
  highlights: string[];
  nextActions: string[];
}

export function buildDailyFounderSummary(
  monitor: MonitorReport,
  queue: ApprovalQueue,
  ledger: CostLedger,
  date = new Date().toISOString().slice(0, 10)
): DailyFounderSummary {
  const duplicates = monitor.runs.reduce((sum, run) => sum + (run.diagnosis?.duplicates.length || 0), 0);
  const pending = pendingApprovals(queue);
  const failedTitles = monitor.runs.filter((run) => run.failed).map((run) => run.title || `run ${run.runId}`);

  return {
    generatedAt: new Date().toISOString(),
    date,
    milestone: '0.2.3',
    aiUsed: false,
    productionCodeModified: false,
    autoMerge: false,
    autoDeploy: false,
    runsInspected: monitor.runsInspected,
    failedRuns: monitor.failedRuns,
    successfulRuns: monitor.successfulRuns,
    duplicateIssues: duplicates,
    pendingApprovals: pending.length,
    estimatedCostUsd: ledger.estimatedCostUsd,
    founderSpendingAuthorizedUsd: 0,
    highlights: [
      `${monitor.successfulRuns} successful runs and ${monitor.failedRuns} failed runs were inspected.`,
      failedTitles.length ? `Failed runs: ${failedTitles.slice(0, 5).join('; ')}` : 'No failed runs in this poll.',
      `${duplicates} duplicate issue fingerprints were recognized.`,
      `Estimated orchestrator cost: $${ledger.estimatedCostUsd.toFixed(2)}.`,
    ],
    nextActions: pending.length
      ? [
          'Review the local approval queue before any code change, pull request, merge, or deploy.',
          'Do not import n8n workflows or enable paid agents until separately approved.',
        ]
      : ['No pending approvals. Keep production deploy and merge founder-controlled.'],
  };
}

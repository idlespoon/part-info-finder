import { pendingApprovals, type ApprovalQueue } from './approval-queue';
import type { CostLedger } from './costs';
import type { MonitorReport } from './monitor';
import type { RootCauseReport } from './root-cause';

export interface DailyFounderSummary {
  generatedAt: string;
  date: string;
  milestone: '0.2.4';
  aiUsed: false;
  productionCodeModified: false;
  autoMerge: false;
  autoDeploy: false;
  runsInspected: number;
  failedRuns: number;
  successfulRuns: number;
  duplicateIssues: number;
  rootCauseCount: number;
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
  date = new Date().toISOString().slice(0, 10),
  rootCauses?: RootCauseReport
): DailyFounderSummary {
  const duplicates = monitor.runs.reduce((sum, run) => sum + (run.diagnosis?.duplicates.length || 0), 0);
  const pending = pendingApprovals(queue);
  const ranked = (rootCauses?.groups || []).slice(0, 5).map((group) => `#${group.rank} ${group.signature} (${group.occurrenceCount} errors / ${group.runIds.length} runs)`);

  return {
    generatedAt: new Date().toISOString(),
    date,
    milestone: '0.2.4',
    aiUsed: false,
    productionCodeModified: false,
    autoMerge: false,
    autoDeploy: false,
    runsInspected: monitor.runsInspected,
    failedRuns: monitor.failedRuns,
    successfulRuns: monitor.successfulRuns,
    duplicateIssues: duplicates,
    rootCauseCount: rootCauses?.groupCount || 0,
    pendingApprovals: pending.length,
    estimatedCostUsd: ledger.estimatedCostUsd,
    founderSpendingAuthorizedUsd: 0,
    highlights: [
      `${monitor.successfulRuns} successful runs and ${monitor.failedRuns} failed runs were inspected.`,
      ranked.length ? `Ranked root causes: ${ranked.join('; ')}` : 'No failed-run root causes in this poll.',
      `${rootCauses?.defectCount || 0} individual defects were grouped into ${rootCauses?.groupCount || 0} root causes.`,
      `${duplicates} duplicate issue fingerprints were recognized.`,
      `Estimated orchestrator cost: $${ledger.estimatedCostUsd.toFixed(2)}.`,
    ],
    nextActions: pending.length
      ? [
          'Review the local approval queue at root-cause level before any code change, pull request, merge, or deploy.',
          'Do not enable paid agents, public webhooks, or autonomous code modification.',
        ]
      : ['No pending approvals. Keep production deploy and merge founder-controlled.'],
  };
}

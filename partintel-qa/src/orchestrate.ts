import fs from 'fs';
import path from 'path';
import {
  createApprovalQueue,
  enqueueFounderGate,
  enqueueRootCauseReviews,
  supersedePerErrorReviews,
  supersedeRegroupedReviews,
  type ApprovalQueue,
} from './approval-queue';
import { assertWithinCostCap, createCostLedger, recordGithubApiUsage, type CostLedger } from './costs';
import { buildDailyFounderSummary, type DailyFounderSummary } from './daily-summary';
import { describeGithubCredentials } from './github-api';
import type { GithubRunSummary } from './github-ci';
import { assertPaidAutomationDisabled, DEFAULT_LIMITS } from './limits';
import {
  monitorFromRunList,
  monitorGithubActions,
  type GithubWorkflowRunsResponse,
  type MonitorReport,
} from './monitor';
import { groupMonitorFailures, type RootCauseReport } from './root-cause';
import type { KnownIssue } from './types';

export interface OrchestratorResult {
  generatedAt: string;
  milestone: '0.2.4';
  aiUsed: false;
  productionCodeModified: false;
  autoMerge: false;
  autoDeploy: false;
  monitor: MonitorReport;
  rootCauses: RootCauseReport;
  queue: ApprovalQueue;
  summary: DailyFounderSummary;
  costs: CostLedger;
}

function readJsonIfPresent<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

function writeJson(filePath: string, value: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

export function runOrchestrator(options: {
  reportsDir: string;
  n8nFilesDir?: string;
  known?: KnownIssue[];
  fixtureRuns?: GithubWorkflowRunsResponse;
  fixtureDetails?: Record<number, { jobs?: GithubRunSummary['jobs']; log?: string }>;
  live?: boolean;
}): OrchestratorResult {
  assertPaidAutomationDisabled(DEFAULT_LIMITS);
  const known = options.known || [];
  const existingQueue = readJsonIfPresent<ApprovalQueue>(path.join(options.reportsDir, 'approval-queue.json'), createApprovalQueue());
  const queue = createApprovalQueue(existingQueue.items || []);
  const monitor = options.live
    ? monitorGithubActions(known)
    : monitorFromRunList(options.fixtureRuns || { total_count: 0, workflow_runs: [] }, known, options.fixtureDetails || {});
  const ledger = recordGithubApiUsage(createCostLedger(), monitor.limitState.apiCalls);
  assertWithinCostCap(ledger);

  const rootCauses = groupMonitorFailures(monitor.runs);
  supersedePerErrorReviews(queue);
  enqueueRootCauseReviews(queue, rootCauses.groups);
  supersedeRegroupedReviews(queue, rootCauses.groups);
  enqueueFounderGate(queue, 'code-change', 'Any corrective code change requires founder approval');
  enqueueFounderGate(queue, 'pull-request', 'Pull request creation requires founder approval');
  enqueueFounderGate(queue, 'merge', 'Merge to main requires founder approval');
  enqueueFounderGate(queue, 'deploy', 'Production deployment requires founder approval');
  enqueueFounderGate(queue, 'n8n-import', 'Importing the n8n orchestrator requires founder approval');
  enqueueFounderGate(queue, 'paid-ai', 'Paid AI diagnosis requires founder approval');
  enqueueFounderGate(queue, 'cursor-cloud-agent', 'Cursor Cloud Agent execution requires founder approval');

  const summary = buildDailyFounderSummary(monitor, queue, ledger, undefined, rootCauses);
  const result: OrchestratorResult = {
    generatedAt: new Date().toISOString(),
    milestone: '0.2.4',
    aiUsed: false,
    productionCodeModified: false,
    autoMerge: false,
    autoDeploy: false,
    monitor: {
      ...monitor,
      credentials: {
        storedInRepo: false,
        recommendedScopes: describeGithubCredentials().recommendedScopes,
      },
    },
    rootCauses,
    queue,
    summary,
    costs: ledger,
  };

  writeJson(path.join(options.reportsDir, 'latest-monitor.json'), result.monitor);
  writeJson(path.join(options.reportsDir, 'root-cause-report.json'), result.rootCauses);
  writeJson(path.join(options.reportsDir, 'approval-queue.json'), result.queue);
  writeJson(path.join(options.reportsDir, 'daily-summary.json'), result.summary);
  writeJson(path.join(options.reportsDir, 'cost-ledger.json'), result.costs);
  writeJson(path.join(options.reportsDir, 'latest-orchestrator.json'), result);

  if (options.n8nFilesDir) {
    writeJson(path.join(options.n8nFilesDir, 'latest-orchestrator.json'), result);
    writeJson(path.join(options.n8nFilesDir, 'approval-queue.json'), result.queue);
    writeJson(path.join(options.n8nFilesDir, 'daily-summary.json'), result.summary);
    writeJson(path.join(options.n8nFilesDir, 'root-cause-report.json'), result.rootCauses);
  }

  return result;
}

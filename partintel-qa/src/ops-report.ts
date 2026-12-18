import fs from 'fs';
import path from 'path';
import { createApprovalQueue, type ApprovalQueue } from './approval-queue';
import { createCostLedger, type CostLedger } from './costs';
import { liveAuditSeverityForTitle, type AuditReport } from './audit-severity';
import { classifyDependencyPullRequests, type DependencyPullRequest } from './dependency-policy';
import { buildFounderOperationsReport, type FounderOperationsReport } from './founder-ops';
import { RECOMMENDED_GITHUB_SCOPES } from './github-api';
import { evaluateOpenPullRequests, listOpenPullRequests, readIntegrationStatus } from './github-prs';
import { updateIssueLifecycle, type TrackedIssue } from './issue-lifecycle';
import type { MonitorReport } from './monitor';
import { evaluatePullRequestReadiness, type PullRequestSnapshot } from './pr-readiness';
import type { RootCauseReport } from './root-cause';

function readJsonIfPresent<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

function writeJson(filePath: string, value: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

export function runFounderOpsReport(options: {
  reportsDir: string;
  n8nFilesDir?: string;
  live?: boolean;
  fixturePullRequests?: PullRequestSnapshot[];
  fixtureDependencyPulls?: DependencyPullRequest[];
  integration?: FounderOperationsReport['integration'];
  n8nStatus?: {
    workflowStatus: string;
    lastSuccessfulExecution: string | null;
    failedExecutions: number | null;
  };
}): FounderOperationsReport {
  const monitor = readJsonIfPresent<MonitorReport>(path.join(options.reportsDir, 'latest-monitor.json'), {
    generatedAt: new Date().toISOString(),
    repo: 'idlespoon/part-info-finder',
    aiUsed: false,
    productionCodeModified: false,
    runsInspected: 0,
    failedRuns: 0,
    successfulRuns: 0,
    runs: [],
    limits: {
      maxRunsPerPoll: 20,
      maxFailedLogs: 20,
      maxLogChars: 20000,
      maxApiCallsPerRun: 50,
      maxRetries: 3,
      retryBackoffMs: 250,
      paidAiEnabled: false,
      cursorCloudAgentsEnabled: false,
      maxEstimatedCostUsd: 0,
    },
    limitState: { apiCalls: 0, retries: 0, logsFetched: 0 },
    credentials: { storedInRepo: false, recommendedScopes: [...RECOMMENDED_GITHUB_SCOPES] },
  });
  const rootCauses = readJsonIfPresent<RootCauseReport>(path.join(options.reportsDir, 'root-cause-report.json'), {
    generatedAt: new Date().toISOString(),
    milestone: '0.2.4',
    failedRuns: 0,
    defectCount: 0,
    groupCount: 0,
    groups: [],
  });
  const queue = readJsonIfPresent<ApprovalQueue>(path.join(options.reportsDir, 'approval-queue.json'), createApprovalQueue());
  const costs = readJsonIfPresent<CostLedger>(path.join(options.reportsDir, 'cost-ledger.json'), createCostLedger());
  const previousIssues = readJsonIfPresent<TrackedIssue[]>(path.join(options.reportsDir, 'issue-lifecycle.json'), []);
  const lifecycle = updateIssueLifecycle(previousIssues, rootCauses);

  let pulls = options.fixturePullRequests || [];
  let dependencyPulls = options.fixtureDependencyPulls || [];
  if (options.live) {
    const listed = listOpenPullRequests();
    if (!listed.ok) {
      throw new Error(listed.error || 'Unable to list GitHub pull requests');
    }
    pulls = listed.pulls;
    const workspaceRoot = path.resolve(options.reportsDir, '..', '..');
    const cache = new Map<string, AuditReport | null>();
    dependencyPulls = listed.dependencyPulls.map((item) => {
      const currentAuditSeverity = liveAuditSeverityForTitle(item.title, workspaceRoot, cache);
      return {
        ...item,
        currentAuditSeverity,
        auditUnavailable: currentAuditSeverity === undefined && Boolean(item.title.match(/in \/(partintel-qa|partinfo-finder)\b/i)),
      };
    });
  }

  const report = buildFounderOperationsReport({
    monitor,
    rootCauses,
    lifecycle,
    queue,
    costs,
    pullRequests: options.live ? evaluateOpenPullRequests(pulls) : pulls.map(evaluatePullRequestReadiness),
    dependencyUpdates: classifyDependencyPullRequests(dependencyPulls),
    integration: options.live ? readIntegrationStatus() : options.integration,
    n8n: options.n8nStatus || {
      workflowStatus: 'inactive-manual-only',
      lastSuccessfulExecution: null,
      failedExecutions: null,
    },
  });

  writeJson(path.join(options.reportsDir, 'issue-lifecycle.json'), [...lifecycle.open, ...lifecycle.resolved]);
  writeJson(path.join(options.reportsDir, 'founder-ops-report.json'), report);
  if (options.n8nFilesDir) {
    writeJson(path.join(options.n8nFilesDir, 'founder-ops-report.json'), report);
  }
  return report;
}

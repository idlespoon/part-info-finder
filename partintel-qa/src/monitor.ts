import { diagnoseFailures } from './diagnose';
import { failuresFromGithubRun, fetchFailedRunLog, type GithubRunSummary } from './github-ci';
import {
  DEFAULT_REPO,
  githubApiGet,
  listWorkflowRunsPath,
  RECOMMENDED_GITHUB_SCOPES,
  workflowJobsPath,
  type GithubTransport,
} from './github-api';
import { canFetchLog, createLimitState, DEFAULT_LIMITS, type ExecutionLimits, type LimitState } from './limits';
import { redactSecrets } from './redact';
import type { DefectDiagnosisReport, KnownIssue } from './types';

export interface GithubWorkflowRunApi {
  id: number;
  name?: string;
  display_title?: string;
  status?: string;
  conclusion?: string | null;
  head_branch?: string;
  event?: string;
  html_url?: string;
}

export interface GithubWorkflowRunsResponse {
  total_count: number;
  workflow_runs: GithubWorkflowRunApi[];
}

export interface MonitoredRun {
  runId: number;
  name?: string;
  title?: string;
  branch?: string;
  event?: string;
  status?: string;
  conclusion?: string | null;
  url?: string;
  failed: boolean;
  diagnosis?: DefectDiagnosisReport;
}

export interface MonitorReport {
  generatedAt: string;
  repo: string;
  aiUsed: false;
  productionCodeModified: false;
  runsInspected: number;
  failedRuns: number;
  successfulRuns: number;
  runs: MonitoredRun[];
  limits: ExecutionLimits;
  limitState: LimitState;
  credentials: {
    storedInRepo: false;
    recommendedScopes: string[];
  };
}

function toSummary(run: GithubWorkflowRunApi, jobs: GithubRunSummary['jobs'] = []): GithubRunSummary {
  return {
    databaseId: run.id,
    name: run.name,
    conclusion: run.conclusion,
    displayTitle: run.display_title,
    headBranch: run.head_branch,
    event: run.event,
    url: run.html_url,
    jobs,
  };
}

export function monitorFromRunList(
  payload: GithubWorkflowRunsResponse,
  known: KnownIssue[] = [],
  details: Record<number, { jobs?: GithubRunSummary['jobs']; log?: string }> = {}
): MonitorReport {
  const runs: MonitoredRun[] = payload.workflow_runs.slice(0, DEFAULT_LIMITS.maxRunsPerPoll).map((run) => {
    const failed = run.conclusion === 'failure';
    const detail = details[run.id] || {};
    const parsedFailures = failed ? failuresFromGithubRun(toSummary(run, detail.jobs), detail.log || '') : [];
    const failures =
      failed && parsedFailures.length === 0
        ? [
            {
              check: 'unknown' as const,
              name: `${run.name || 'GitHub Actions'} failed`,
              message: `${run.display_title || run.name || 'Workflow run'} failed on ${run.head_branch || 'unknown branch'}`,
            },
          ]
        : parsedFailures;
    const diagnosis = failed
      ? diagnoseFailures(failures, known, 'github-run', {
          branch: run.head_branch,
        })
      : undefined;
    return {
      runId: run.id,
      name: run.name,
      title: run.display_title,
      branch: run.head_branch,
      event: run.event,
      status: run.status,
      conclusion: run.conclusion,
      url: run.html_url,
      failed,
      diagnosis,
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    repo: DEFAULT_REPO,
    aiUsed: false,
    productionCodeModified: false,
    runsInspected: runs.length,
    failedRuns: runs.filter((run) => run.failed).length,
    successfulRuns: runs.filter((run) => run.conclusion === 'success').length,
    runs,
    limits: DEFAULT_LIMITS,
    limitState: createLimitState(),
    credentials: {
      storedInRepo: false,
      recommendedScopes: [...RECOMMENDED_GITHUB_SCOPES],
    },
  };
}

export function monitorGithubActions(
  known: KnownIssue[] = [],
  repo = DEFAULT_REPO,
  limits: ExecutionLimits = DEFAULT_LIMITS,
  transport?: GithubTransport
): MonitorReport {
  const state = createLimitState();
  const listed = githubApiGet(listWorkflowRunsPath(repo, limits.maxRunsPerPoll), state, limits, transport);
  if (!listed.ok) {
    throw new Error(listed.error || 'Unable to list GitHub Actions runs');
  }
  const payload = JSON.parse(listed.body) as GithubWorkflowRunsResponse;
  const details: Record<number, { jobs?: GithubRunSummary['jobs']; log?: string }> = {};

  for (const run of payload.workflow_runs.filter((item) => item.conclusion === 'failure')) {
    if (!canFetchLog(state, limits)) break;
    const jobsResult = githubApiGet(workflowJobsPath(run.id, repo), state, limits, transport);
    if (jobsResult.ok) {
      const jobsPayload = JSON.parse(jobsResult.body) as { jobs?: GithubRunSummary['jobs'] };
      details[run.id] = { jobs: jobsPayload.jobs || [] };
    }
    const logResult = fetchFailedRunLog(run.id, repo);
    state.logsFetched += 1;
    state.apiCalls += 1;
    if (logResult.ok) {
      details[run.id] = {
        ...(details[run.id] || {}),
        log: redactSecrets(logResult.log).slice(0, limits.maxLogChars),
      };
    }
  }

  const report = monitorFromRunList(payload, known, details);
  report.limitState = state;
  report.limits = limits;
  report.repo = repo;
  return report;
}

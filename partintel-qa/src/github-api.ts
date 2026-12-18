import { spawnSync } from 'child_process';
import { canMakeApiCall, DEFAULT_LIMITS, type ExecutionLimits, type LimitState } from './limits';
import { redactSecrets } from './redact';
import { withBoundedRetry } from './retry';

export interface GithubApiResult {
  ok: boolean;
  status: number;
  body: string;
  error?: string;
}

export type GithubTransport = (path: string) => GithubApiResult;

const DEFAULT_REPO = 'idlespoon/part-info-finder';

export const RECOMMENDED_GITHUB_SCOPES = [
  'actions:read',
  'contents:read',
  'metadata:read',
  'pull-requests:read',
  'statuses:read',
];

function credentialSource(): 'env-token' | 'gh-cli' | 'missing' {
  if (process.env.GH_TOKEN || process.env.GITHUB_TOKEN) return 'env-token';
  const gh = spawnSync('gh', ['auth', 'status'], { encoding: 'utf8', shell: false });
  return gh.status === 0 ? 'gh-cli' : 'missing';
}

export function describeGithubCredentials(): {
  source: 'env-token' | 'gh-cli' | 'missing';
  storedInRepo: false;
  recommendedScopes: string[];
} {
  return {
    source: credentialSource(),
    storedInRepo: false,
    recommendedScopes: [...RECOMMENDED_GITHUB_SCOPES],
  };
}

function runGhApi(apiPath: string): GithubApiResult {
  const result = spawnSync('gh', ['api', apiPath], {
    encoding: 'utf8',
    shell: false,
    maxBuffer: 10 * 1024 * 1024,
  });
  const stderr = redactSecrets(result.stderr || '');
  if (result.status !== 0) {
    return {
      ok: false,
      status: /HTTP 429/.test(stderr) ? 429 : 1,
      body: '',
      error: stderr || 'gh api request failed',
    };
  }
  return { ok: true, status: 200, body: result.stdout || '' };
}

export function githubApiGet(
  apiPath: string,
  state: LimitState,
  limits: ExecutionLimits = DEFAULT_LIMITS,
  transport: GithubTransport = runGhApi
): GithubApiResult {
  if (!canMakeApiCall(state, limits)) {
    return { ok: false, status: 0, body: '', error: 'API call limit reached for this orchestrator run' };
  }

  return withBoundedRetry(() => {
    state.apiCalls += 1;
    const result = transport(apiPath);
    if (!result.ok) {
      throw new Error(result.error || `GitHub API request failed with status ${result.status}`);
    }
    return result;
  }, state, limits);
}

export function listWorkflowRunsPath(repo = DEFAULT_REPO, perPage = DEFAULT_LIMITS.maxRunsPerPoll): string {
  return `repos/${repo}/actions/runs?per_page=${perPage}`;
}

export function workflowRunPath(runId: number, repo = DEFAULT_REPO): string {
  return `repos/${repo}/actions/runs/${runId}`;
}

export function workflowJobsPath(runId: number, repo = DEFAULT_REPO): string {
  return `repos/${repo}/actions/runs/${runId}/jobs`;
}

export { DEFAULT_REPO };

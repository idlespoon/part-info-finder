import { spawnSync } from 'child_process';
import { evaluatePullRequestReadiness, type PullRequestCheck, type PullRequestReadiness, type PullRequestSnapshot } from './pr-readiness';
import { redactSecrets } from './redact';
import type { DependencyPullRequest } from './dependency-policy';

const DEFAULT_REPO = 'idlespoon/part-info-finder';

function runGh(args: string[]): { ok: boolean; stdout: string; stderr: string } {
  const result = spawnSync('gh', args, { encoding: 'utf8', shell: false });
  return { ok: result.status === 0, stdout: result.stdout || '', stderr: redactSecrets(result.stderr || '') };
}

export function listOpenPullRequests(repo = DEFAULT_REPO): { ok: boolean; error?: string; pulls: PullRequestSnapshot[]; dependencyPulls: DependencyPullRequest[] } {
  const listed = runGh([
    'pr',
    'list',
    '--repo',
    repo,
    '--state',
    'open',
    '--limit',
    '50',
    '--json',
    'number,title,state,isDraft,mergeable,headRefName,labels,files',
  ]);
  if (!listed.ok) {
    return { ok: false, error: listed.stderr || 'gh pr list failed', pulls: [], dependencyPulls: [] };
  }

  const raw = JSON.parse(listed.stdout) as Array<{
    number: number;
    title: string;
    state: string;
    isDraft?: boolean;
    mergeable?: string;
    headRefName?: string;
    labels?: Array<{ name: string }>;
    files?: Array<{ path: string }>;
  }>;

  const pulls: PullRequestSnapshot[] = [];
  const dependencyPulls: DependencyPullRequest[] = [];

  for (const item of raw) {
    const checksResult = runGh(['pr', 'checks', String(item.number), '--repo', repo]);
    const checks: PullRequestCheck[] = (checksResult.stdout || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, state] = line.split('\t');
        const conclusion = /pass/i.test(state) ? 'SUCCESS' : /fail/i.test(state) ? 'FAILURE' : null;
        return { name, conclusion, status: conclusion ? 'COMPLETED' : 'IN_PROGRESS' };
      });
    pulls.push({
      number: item.number,
      title: item.title,
      state: item.state,
      isDraft: item.isDraft,
      mergeable: item.mergeable,
      headRefName: item.headRefName,
      checks,
    });
    if (/^Bump /i.test(item.title) || (item.headRefName || '').startsWith('dependabot/')) {
      const details = runGh(['pr', 'view', String(item.number), '--repo', repo, '--json', 'body,labels']);
      let body = '';
      let labels = (item.labels || []).map((label) => label.name);
      if (details.ok) {
        const parsed = JSON.parse(details.stdout) as { body?: string; labels?: Array<{ name: string }> };
        body = parsed.body || '';
        labels = (parsed.labels || []).map((label) => label.name);
      }
      dependencyPulls.push({
        number: item.number,
        title: item.title,
        state: item.state,
        files: (item.files || []).map((file) => file.path),
        labels,
        body,
        failingChecks: checks.filter((check) => check.conclusion === 'FAILURE').map((check) => check.name),
      });
    }
  }

  return { ok: true, pulls, dependencyPulls };
}

export function evaluateOpenPullRequests(pulls: PullRequestSnapshot[]): PullRequestReadiness[] {
  return pulls.map(evaluatePullRequestReadiness);
}

export function readIntegrationStatus(repo = DEFAULT_REPO): {
  pullRequest14State: string | null;
  pullRequest14MergedAt: string | null;
  pullRequest14MergedBy: string | null;
  mainVercelStatus: string | null;
  mainVercelUrl: string | null;
  githubDeployments: number | null;
} {
  const pr = runGh(['pr', 'view', '14', '--repo', repo, '--json', 'state,mergedAt,mergedBy']);
  const status = runGh(['api', `repos/${repo}/commits/main/status`]);
  const deployments = runGh(['api', `repos/${repo}/deployments?per_page=10`]);
  let pullRequest14State: string | null = null;
  let pullRequest14MergedAt: string | null = null;
  let pullRequest14MergedBy: string | null = null;
  if (pr.ok) {
    const parsed = JSON.parse(pr.stdout) as { state?: string; mergedAt?: string | null; mergedBy?: { login?: string } | null };
    pullRequest14State = parsed.state || null;
    pullRequest14MergedAt = parsed.mergedAt || null;
    pullRequest14MergedBy = parsed.mergedBy?.login || null;
  }
  let mainVercelStatus: string | null = null;
  let mainVercelUrl: string | null = null;
  if (status.ok) {
    const parsed = JSON.parse(status.stdout) as { statuses?: Array<{ context?: string; state?: string; target_url?: string }> };
    const vercel = (parsed.statuses || []).find((item) => item.context === 'Vercel');
    if (!parsed.statuses || parsed.statuses.length === 0) {
      mainVercelStatus = 'no-status';
    } else {
      mainVercelStatus = vercel?.state || null;
      mainVercelUrl = vercel?.target_url || null;
    }
  }
  let githubDeployments: number | null = null;
  if (deployments.ok) {
    const parsed = JSON.parse(deployments.stdout) as unknown[];
    githubDeployments = Array.isArray(parsed) ? parsed.length : null;
  }
  return {
    pullRequest14State,
    pullRequest14MergedAt,
    pullRequest14MergedBy,
    mainVercelStatus,
    mainVercelUrl,
    githubDeployments,
  };
}

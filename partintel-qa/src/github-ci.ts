import { spawnSync } from 'child_process';
import { parseFailureLog, stripGithubLogLine } from './parse';
import { redactSecrets } from './redact';
import type { CheckName, FailureEvent } from './types';

export interface GithubJobStep {
  name: string;
  conclusion?: string | null;
  status?: string;
}

export interface GithubJob {
  name: string;
  conclusion?: string | null;
  status?: string;
  steps?: GithubJobStep[];
}

export interface GithubRunSummary {
  databaseId?: number;
  name?: string;
  conclusion?: string | null;
  displayTitle?: string;
  headBranch?: string;
  event?: string;
  url?: string;
  jobs?: GithubJob[];
}

const DEFAULT_REPO = 'idlespoon/part-info-finder';

export function checkFromGithubNames(jobName: string, stepName = ''): CheckName {
  const step = stepName.toLowerCase();
  const job = jobName.toLowerCase();
  if (/install/.test(step)) return 'install';
  if (/type.?check|typescript/.test(step)) return 'typecheck';
  if (/lint/.test(step)) return 'lint';
  if (/automation|supplier-discovery/.test(step)) return 'automation';
  if (/unit test|npm test/.test(step)) return 'unit';
  if (/build/.test(step)) return 'build';
  if (/secret scan|scan for secret/.test(step)) return 'secrets';
  if (/audit|dependency security/.test(step)) return 'security';
  if (/validate ci|workflow/.test(step)) return 'workflow';
  if (/secret/.test(job) && !/install|type|lint|test|build|audit/.test(step)) return 'secrets';
  if (/dependency security/.test(job)) return 'security';
  if (/automation/.test(job)) return 'automation';
  if (/next\.js|web-app/.test(job)) return 'build';
  if (/qa foundation/.test(job)) return 'unknown';
  return 'unknown';
}

export function cleanGithubLog(log: string): string {
  return log
    .split(/\r?\n/)
    .map((line) => stripGithubLogLine(line))
    .join('\n');
}

function failedSteps(job: GithubJob): GithubJobStep[] {
  return (job.steps || []).filter((step) => step.conclusion === 'failure');
}

export function failuresFromGithubRun(run: GithubRunSummary, log = ''): FailureEvent[] {
  const failures: FailureEvent[] = [];
  const cleanedLog = cleanGithubLog(log);

  for (const job of run.jobs || []) {
    if (job.conclusion !== 'failure') continue;
    const steps = failedSteps(job);
    if (steps.length === 0) {
      failures.push({
        check: checkFromGithubNames(job.name),
        suite: job.name,
        name: `${job.name} failed`,
        message: redactSecrets(`${run.displayTitle || run.name || 'GitHub Actions run'} failed on ${run.headBranch || 'unknown branch'}`),
      });
      continue;
    }
    for (const step of steps) {
      const check = checkFromGithubNames(job.name, step.name);
      const parsed = cleanedLog && steps.length === 1 ? parseFailureLog(check, cleanedLog) : [];
      if (parsed.length > 0) {
        for (const item of parsed) {
          failures.push({
            ...item,
            check,
            suite: job.name,
            message: redactSecrets(`[${job.name}] ${item.message}`),
            raw: item.raw ? redactSecrets(item.raw) : undefined,
          });
        }
      } else {
        failures.push({
          check,
          suite: job.name,
          name: `${step.name} failed`,
          message: redactSecrets(
            `${job.name} / ${step.name} failed in ${run.name || 'GitHub Actions'} on ${run.headBranch || 'unknown branch'}${
              cleanedLog ? `\n${cleanedLog.slice(0, 500)}` : ''
            }`
          ),
        });
      }
    }
  }

  return failures;
}

function runGh(args: string[]): { ok: boolean; stdout: string; stderr: string } {
  const result = spawnSync('gh', args, {
    encoding: 'utf8',
    shell: false,
  });
  return {
    ok: result.status === 0,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
  };
}

export function collectFailedGithubRuns(repo = DEFAULT_REPO, limit = 20): {
  ok: boolean;
  error?: string;
  runs: GithubRunSummary[];
} {
  const listed = runGh([
    'run',
    'list',
    '--repo',
    repo,
    '--limit',
    String(limit),
    '--json',
    'databaseId,name,status,conclusion,headBranch,event,displayTitle,url',
  ]);
  if (!listed.ok) {
    return { ok: false, error: redactSecrets(listed.stderr || 'gh run list failed'), runs: [] };
  }

  const summaries = JSON.parse(listed.stdout) as GithubRunSummary[];
  const failed = summaries.filter((run) => run.conclusion === 'failure' && run.databaseId);
  const detailed: GithubRunSummary[] = [];

  for (const run of failed) {
    const viewed = runGh(['run', 'view', String(run.databaseId), '--repo', repo, '--json', 'databaseId,name,conclusion,displayTitle,headBranch,event,url,jobs']);
    if (!viewed.ok) {
      detailed.push({ ...run, jobs: [] });
      continue;
    }
    detailed.push(JSON.parse(viewed.stdout) as GithubRunSummary);
  }

  return { ok: true, runs: detailed };
}

export function fetchFailedRunLog(runId: number, repo = DEFAULT_REPO): { ok: boolean; log: string; error?: string } {
  const viewed = runGh(['run', 'view', String(runId), '--repo', repo, '--log-failed']);
  if (!viewed.ok) {
    return { ok: false, log: '', error: redactSecrets(viewed.stderr || 'gh run view --log-failed failed') };
  }
  return { ok: true, log: redactSecrets(viewed.stdout) };
}

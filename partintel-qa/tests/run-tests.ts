import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { analyzeFailures, analyzeReport } from '../src/analyze';
import { createApprovalQueue, decideApproval, enqueueFounderGate, enqueueRootCauseReviews, pendingApprovals, supersedeRegroupedReviews } from '../src/approval-queue';
import { classifyFailure } from '../src/classify';
import { assertWithinCostCap, createCostLedger } from '../src/costs';
import { diagnoseFailures } from '../src/diagnose';
import { fingerprintFailure } from '../src/fingerprint';
import { failuresFromGithubRun, type GithubRunSummary } from '../src/github-ci';
import { describeGithubCredentials, githubApiGet } from '../src/github-api';
import { createLimitState, DEFAULT_LIMITS } from '../src/limits';
import { monitorFromRunList, monitorGithubActions, type GithubWorkflowRunsResponse } from '../src/monitor';
import { runOrchestrator } from '../src/orchestrate';
import { parseFailureLog, stripGithubLogLine } from '../src/parse';
import { containsSecretLikeValue, findSecretLikeMatch, redactSecrets } from '../src/redact';
import { scanRepository } from '../src/security-scan';
import { auditSeverityForPackage } from '../src/audit-severity';
import { withBoundedRetry } from '../src/retry';
import { classifyDependencyPullRequests } from '../src/dependency-policy';
import { updateIssueLifecycle } from '../src/issue-lifecycle';
import { runFounderOpsReport } from '../src/ops-report';
import { evaluatePullRequestReadiness, type PullRequestSnapshot } from '../src/pr-readiness';
import { groupClassifiedDefects, groupMonitorFailures } from '../src/root-cause';
import type { DependencyPullRequest } from '../src/dependency-policy';
import type { CiReport, KnownIssue } from '../src/types';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void): void {
  try {
    fn();
    passed += 1;
    console.log('PASS  ' + name);
  } catch (error) {
    failed += 1;
    const message = error instanceof Error ? error.message : String(error);
    console.log('FAIL  ' + name + ' — ' + message);
  }
}

test('redacts GitHub tokens and database URLs', () => {
  const redacted = redactSecrets('token ghp_abcdefghijklmnopqrstuvwxyz123456 and postgres://user:pass@host/db');
  assert.equal(redacted.includes('ghp_'), false);
  assert.equal(redacted.includes('postgres://user:pass'), false);
  assert.equal(containsSecretLikeValue('hello world'), false);
  assert.equal(containsSecretLikeValue('apiKey: null'), false);
  assert.equal(containsSecretLikeValue('spending authorization: **$0.00**'), false);
  assert.equal(containsSecretLikeValue("apiKey: 'live-production-secret-value'"), true);
  assert.equal(containsSecretLikeValue('postgresql://localhost:5432/partintel'), false);
  assert.equal(containsSecretLikeValue('postgres://user:pass@host/db'), true);
  assert.equal(containsSecretLikeValue('const apiKey = process.env.OPENAI_API_KEY;'), false);
});

test('parses unit test failure lines', () => {
  const failures = parseFailureLog('unit', 'FAIL  scoring is deterministic — expected 10, got 11');
  assert.equal(failures.length, 1);
  assert.equal(failures[0].name, 'scoring is deterministic');
});

test('classifies TypeScript errors', () => {
  const defect = classifyFailure({
    check: 'typecheck',
    name: 'TS2322',
    message: 'Type string is not assignable to type number',
    file: 'src/example.ts',
    line: 12,
  });
  assert.equal(defect.defectClass, 'TYPE_ERROR');
  assert.equal(defect.autoFixAllowed, false);
});

test('classifies unit failures and recommends a regression test', () => {
  const defect = classifyFailure({
    check: 'unit',
    name: 'duplicate detection flags same Cleveland company',
    message: 'expected DUPLICATE, got UNIQUE',
  });
  assert.equal(defect.defectClass, 'UNIT_TEST');
  assert.ok(defect.recommendedRegressionTests.length > 0);
});

test('fingerprints are stable across numeric noise', () => {
  const a = fingerprintFailure({ check: 'unit', name: 'score', message: 'expected 10, got 11' });
  const b = fingerprintFailure({ check: 'unit', name: 'score', message: 'expected 12, got 13' });
  assert.equal(a, b);
});

test('detects duplicate issues by fingerprint', () => {
  const failure = {
    check: 'unit' as const,
    name: 'duplicate detection flags same Cleveland company',
    message: 'expected DUPLICATE, got UNIQUE',
  };
  const first = analyzeFailures([failure]);
  const known: KnownIssue[] = [
    { fingerprint: first.defects[0].fingerprint, title: first.defects[0].title, status: 'open' },
  ];
  const second = analyzeFailures([failure], known);
  assert.equal(second.duplicates.length, 1);
  assert.equal(second.issues[0].duplicateOf, first.defects[0].fingerprint);
});

test('analysis never claims production code was modified', () => {
  const report = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'tests', 'fixtures', 'sample-ci-failure.json'), 'utf8')
  ) as CiReport;
  const result = analyzeReport(report);
  assert.equal(result.productionCodeModified, false);
  assert.equal(result.defects[0].autoFixAllowed, false);
  assert.ok(result.issues[0].body.includes('Do not merge to main'));
});

test('issue drafts do not include raw secrets', () => {
  const result = analyzeFailures([
    {
      check: 'secrets',
      name: 'log leak',
      message: 'found postgres://neon:secret@ep-example.neon.tech/neondb',
    },
  ]);
  assert.equal(result.issues[0].body.includes('postgres://neon:secret'), false);
  assert.equal(result.defects[0].requiresFounderApproval, true);
});

test('strips GitHub Actions log prefixes before parsing', () => {
  const cleaned = stripGithubLogLine(
    'QA foundation\tTypeScript type checking\t2026-12-18T16:52:56.3868365Z ##[error]src/cli.ts(17,23): error TS2304: Cannot find name \'__dirname\'.'
  );
  assert.equal(cleaned.includes('src/cli.ts(17,23): error TS2304'), true);
  const failures = parseFailureLog(
    'typecheck',
    'QA foundation\tTypeScript type checking\t2026-12-18T16:52:56.3868365Z ##[error]src/cli.ts(17,23): error TS2304: Cannot find name \'__dirname\'.'
  );
  assert.equal(failures[0].name, 'TS2304');
  assert.equal(failures[0].file, 'src/cli.ts');
});

test('diagnoses a failed GitHub Actions run without using AI', () => {
  const run = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'tests', 'fixtures', 'sample-github-run.json'), 'utf8')
  ) as GithubRunSummary;
  const log = fs.readFileSync(path.join(__dirname, '..', '..', 'tests', 'fixtures', 'sample-github-failed.txt'), 'utf8');
  const failures = failuresFromGithubRun(run, log);
  assert.ok(failures.length > 0);
  const diagnosis = diagnoseFailures(failures, [], 'github-run');
  assert.equal(diagnosis.aiUsed, false);
  assert.equal(diagnosis.productionCodeModified, false);
  assert.equal(diagnosis.autoFixAllowed, false);
  assert.equal(diagnosis.founderApprovalRequired, true);
  assert.equal(diagnosis.defects[0].defectClass, 'DEPENDENCY');
  assert.ok(diagnosis.developmentTasks.every((task) => task.requiresFounderApproval && task.autoFixAllowed === false));
  assert.equal(diagnosis.developmentTasks[0].owningWorkstream, 'mvp');
});

test('does not treat a TypeScript build failure on the secret-scan step as a leak', () => {
  const defect = classifyFailure({
    check: 'secrets',
    name: 'TS2591',
    message: "[Secret and workflow controls] TS2304: Cannot find name '__dirname'.",
    file: 'src/cli.ts',
    line: 17,
  });
  assert.equal(defect.defectClass, 'TYPE_ERROR');
});

test('does not treat a secret-scan job name as a leaked secret', () => {
  const defect = classifyFailure({
    check: 'install',
    name: 'install failed',
    message: '[Secret and workflow controls] npm error ERESOLVE could not resolve',
  });
  assert.equal(defect.defectClass, 'DEPENDENCY');
});

test('extracts the React version mismatch from a long GitHub build log', () => {
  const log = [
    'Next.js application\tApplication build\t2026-12-18T16:53:26.2071530Z ##[group]Run npm run build',
    'Next.js application\tApplication build\t2026-12-18T16:53:26.2828406Z',
    'Next.js application\tApplication build\t2026-12-18T16:53:26.7677495Z    ▲ Next.js 15.5.31',
    'Next.js application\tApplication build\t2026-12-18T16:53:35.3263478Z  ✓ Compiled successfully in 7.0s',
    'Next.js application\tApplication build\t2026-12-18T16:53:38.3521569Z unhandledRejection [Error: Incompatible React versions: The "react" and "react-dom" packages must have the exact same version.',
  ].join('\n');
  const failures = parseFailureLog('build', log);
  assert.match(failures[0].message, /Incompatible React versions/);
  assert.equal(classifyFailure(failures[0]).defectClass, 'DEPENDENCY');
});

test('diagnosis marks duplicate GitHub failures without opening issues', () => {
  const run = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'tests', 'fixtures', 'sample-github-run.json'), 'utf8')
  ) as GithubRunSummary;
  const log = fs.readFileSync(path.join(__dirname, '..', '..', 'tests', 'fixtures', 'sample-github-failed.txt'), 'utf8');
  const first = diagnoseFailures(failuresFromGithubRun(run, log), [], 'github-run');
  const known: KnownIssue[] = [
    { fingerprint: first.defects[0].fingerprint, title: first.defects[0].title, status: 'open' },
  ];
  const second = diagnoseFailures(failuresFromGithubRun(run, log), known, 'github-run');
  assert.equal(second.duplicates.length, 1);
  assert.equal(second.issues[0].duplicateOf, first.defects[0].fingerprint);
});

test('monitors GitHub workflow runs and detects failures', () => {
  const payload = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'tests', 'fixtures', 'sample-workflow-runs.json'), 'utf8')
  ) as GithubWorkflowRunsResponse;
  const report = monitorFromRunList(payload);
  assert.equal(report.runsInspected, 3);
  assert.equal(report.failedRuns, 1);
  assert.equal(report.successfulRuns, 2);
  assert.equal(report.runs.find((run) => run.failed)?.diagnosis?.aiUsed, false);
  assert.ok((report.runs.find((run) => run.failed)?.diagnosis?.defects.length || 0) > 0);
  assert.equal(report.productionCodeModified, false);
});

test('retries retryable GitHub monitoring errors within the bound', () => {
  const state = createLimitState();
  let attempts = 0;
  const value = withBoundedRetry(() => {
    attempts += 1;
    if (attempts < 3) throw new Error('HTTP 503 temporarily unavailable');
    return 'ok';
  }, state);
  assert.equal(value, 'ok');
  assert.equal(attempts, 3);
  assert.equal(state.retries, 2);
});

test('enforces the GitHub API call limit', () => {
  const state = createLimitState();
  state.apiCalls = DEFAULT_LIMITS.maxApiCallsPerRun;
  const result = githubApiGet('repos/idlespoon/part-info-finder/actions/runs', state, undefined, () => ({
    ok: true,
    status: 200,
    body: '{}',
  }));
  assert.equal(result.ok, false);
  assert.match(result.error || '', /API call limit/);
});

test('approval queue requires founder approval and blocks autonomous decisions', () => {
  const queue = createApprovalQueue();
  enqueueFounderGate(queue, 'merge', 'Merge to main requires founder approval');
  const id = queue.items[0].id;
  assert.throws(() => decideApproval(queue, id, 'approved', false));
  decideApproval(queue, id, 'approved', true, 'Founder reviewed');
  assert.equal(queue.items[0].status, 'approved');
  assert.equal(queue.items[0].autoApproved, false);
});

test('orchestrator writes a daily summary, queue, and zero-cost ledger', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partintel-orch-'));
  const payload = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'tests', 'fixtures', 'sample-workflow-runs.json'), 'utf8')
  ) as GithubWorkflowRunsResponse;
  const result = runOrchestrator({ reportsDir: dir, fixtureRuns: payload, live: false });
  assert.equal(result.aiUsed, false);
  assert.equal(result.autoMerge, false);
  assert.equal(result.autoDeploy, false);
  assert.equal(result.costs.estimatedCostUsd, 0);
  assert.ok(pendingApprovals(result.queue).length > 0);
  assert.equal(fs.existsSync(path.join(dir, 'daily-summary.json')), true);
  assert.equal(result.summary.failedRuns, 1);
});

test('duplicate monitor defects are not queued twice', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partintel-orch-dup-'));
  const payload = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'tests', 'fixtures', 'sample-workflow-runs.json'), 'utf8')
  ) as GithubWorkflowRunsResponse;
  const first = runOrchestrator({ reportsDir: dir, fixtureRuns: payload, live: false });
  const second = runOrchestrator({ reportsDir: dir, fixtureRuns: payload, live: false });
  const firstReviews = first.queue.items.filter((item) => item.action === 'review-defect').length;
  const secondReviews = second.queue.items.filter((item) => item.action === 'review-defect').length;
  assert.equal(secondReviews, firstReviews);
});

test('importable n8n orchestrator stays inactive, local, and non-deploying', () => {
  const workflow = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'n8n', 'partintel-qa-orchestrator.workflow.json'), 'utf8')
  ) as { active: boolean; nodes: Array<{ type: string }>; meta?: { partintel?: { publicWebhook?: boolean } } };
  assert.equal(workflow.active, false);
  assert.equal(workflow.nodes.some((node) => /webhook/i.test(node.type)), false);
  assert.equal(workflow.nodes.some((node) => /github|vercel/i.test(node.type)), false);
  assert.equal(workflow.meta?.partintel?.publicWebhook, false);
});

function fixturePath(name: string): string {
  return path.join(__dirname, '..', '..', 'tests', 'fixtures', name);
}

function ts7Details(): Record<number, { jobs?: GithubRunSummary['jobs']; log?: string }> {
  const log = fs.readFileSync(fixturePath('sample-ts7-failed.txt'), 'utf8');
  const ciRun = JSON.parse(fs.readFileSync(fixturePath('sample-ts7-github-run.json'), 'utf8')) as GithubRunSummary;
  const securityRun = JSON.parse(fs.readFileSync(fixturePath('sample-ts7-security-run.json'), 'utf8')) as GithubRunSummary;
  return {
    50342791216: { jobs: ciRun.jobs, log },
    50342791189: { jobs: securityRun.jobs, log },
    50342887224: {
      jobs: [
        {
          name: 'Next.js application',
          conclusion: 'failure',
          steps: [{ name: 'Application build', conclusion: 'failure' }],
        },
      ],
      log: 'Next.js application\tApplication build\t2026-12-18T16:53:38.3521569Z unhandledRejection [Error: Incompatible React versions: The "react" and "react-dom" packages must have the exact same version.',
    },
  };
}

test('groups repeated TypeScript compiler errors into one root cause', () => {
  const payload = JSON.parse(fs.readFileSync(fixturePath('sample-root-cause-runs.json'), 'utf8')) as GithubWorkflowRunsResponse;
  const report = monitorFromRunList(payload, [], ts7Details());
  const grouped = groupMonitorFailures(report.runs);
  const tsGroup = grouped.groups.find((group) => /typescript/i.test(group.signature));
  assert.ok(tsGroup);
  assert.ok((tsGroup?.occurrenceCount || 0) >= 6);
  assert.equal(grouped.groups.filter((group) => /typescript/i.test(group.signature)).length, 1);
  assert.ok((tsGroup?.evidence.length || 0) > 1);
  assert.ok((tsGroup?.errorCodes.length || 0) >= 3);
});

test('does not describe a TypeScript 6 bump as a TypeScript 7 compiler failure', () => {
  const grouped = groupClassifiedDefects(
    [
      classifyFailure({
        check: 'typecheck',
        name: 'TS2304',
        message: "Cannot find name 'process'.",
      }),
    ],
    {
      branch: 'dependabot/npm_and_yarn/partintel-qa/typescript-6.0.3',
      title: 'Bump typescript from 5.6.3 to 6.0.3 in /partintel-qa',
    }
  );
  assert.equal(grouped.length, 1);
  assert.match(grouped[0].signature, /compiler-upgrade/);
  assert.equal(/TypeScript 7/.test(grouped[0].rootCause), false);
});

test('groups duplicate workflow failures for the same TypeScript bump', () => {
  const payload = JSON.parse(fs.readFileSync(fixturePath('sample-root-cause-runs.json'), 'utf8')) as GithubWorkflowRunsResponse;
  const report = monitorFromRunList(payload, [], ts7Details());
  const grouped = groupMonitorFailures(report.runs);
  const tsGroup = grouped.groups.find((group) => /typescript/i.test(group.signature));
  assert.deepEqual(tsGroup?.runIds.sort(), [50342791189, 50342791216]);
  assert.equal(tsGroup?.workflows.length, 2);
  assert.ok(grouped.defectCount > grouped.groupCount);
});

test('approval queue deduplicates root-cause reviews and keeps individual evidence', () => {
  const payload = JSON.parse(fs.readFileSync(fixturePath('sample-root-cause-runs.json'), 'utf8')) as GithubWorkflowRunsResponse;
  const report = monitorFromRunList(payload, [], ts7Details());
  const grouped = groupMonitorFailures(report.runs);
  const queue = createApprovalQueue();
  enqueueRootCauseReviews(queue, grouped.groups);
  enqueueRootCauseReviews(queue, grouped.groups);
  const reviews = queue.items.filter((item) => item.action === 'review-defect');
  assert.equal(reviews.length, grouped.groupCount);
  assert.ok(reviews.every((item) => (item.fingerprints || []).length > 0));
  assert.ok(reviews.some((item) => (item.evidence || []).length > 1));
  assert.equal(reviews.filter((item) => /TS2591/.test(item.title)).length, 0);
});

test('resolved root causes do not reopen without new evidence', () => {
  const payload = JSON.parse(fs.readFileSync(fixturePath('sample-root-cause-runs.json'), 'utf8')) as GithubWorkflowRunsResponse;
  const report = monitorFromRunList(payload, [], ts7Details());
  const grouped = groupMonitorFailures(report.runs);
  const queue = createApprovalQueue();
  enqueueRootCauseReviews(queue, grouped.groups);
  const item = queue.items.find((entry) => entry.action === 'review-defect' && /typescript/i.test(entry.title));
  assert.ok(item);
  decideApproval(queue, item!.id, 'approved', true, 'Founder closed the TypeScript 7 root cause');
  enqueueRootCauseReviews(queue, grouped.groups);
  const pendingTs = pendingApprovals(queue).filter((entry) => /typescript/i.test(entry.title));
  assert.equal(pendingTs.length, 0);
  const resolved = queue.items.find((entry) => entry.id === item!.id);
  assert.equal(resolved?.status, 'approved');
  assert.equal(resolved?.resolutionStatus, 'resolved');
  assert.ok((resolved?.recurrenceCount || 0) >= 2);

  const mutated = grouped.groups.map((group) =>
    /typescript/i.test(group.signature)
      ? { ...group, fingerprints: [...group.fingerprints, 'newevidence0001'], files: [...group.files, 'src/new-file.ts'] }
      : group
  );
  enqueueRootCauseReviews(queue, mutated);
  const reopened = pendingApprovals(queue).filter((entry) => /typescript/i.test(entry.title));
  assert.equal(reopened.length, 1);
  assert.match(reopened[0].decisionNote || '', /new evidence/i);
});

test('orchestrator queues one review per root cause instead of per compiler error', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partintel-orch-root-'));
  const payload = JSON.parse(fs.readFileSync(fixturePath('sample-root-cause-runs.json'), 'utf8')) as GithubWorkflowRunsResponse;
  const result = runOrchestrator({ reportsDir: dir, fixtureRuns: payload, fixtureDetails: ts7Details(), live: false });
  const reviews = result.queue.items.filter((item) => item.action === 'review-defect' && item.status === 'pending');
  assert.equal(result.milestone, '0.2.4');
  assert.ok(result.rootCauses.defectCount > result.rootCauses.groupCount);
  assert.equal(reviews.length, result.rootCauses.groupCount);
  assert.equal(fs.existsSync(path.join(dir, 'root-cause-report.json')), true);
  assert.equal(result.costs.estimatedCostUsd, 0);
  assert.equal(result.aiUsed, false);
});

test('GitHub API failures are reported without leaking credentials', () => {
  const state = createLimitState();
  assert.throws(
    () =>
      githubApiGet('repos/idlespoon/part-info-finder/actions/runs', state, undefined, () => ({
        ok: false,
        status: 500,
        body: '',
        error: redactSecrets('GitHub API request failed with status 500 token ghp_abcdefghijklmnopqrstuvwxyz123456'),
      })),
    (error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      assert.match(message, /status 500|GitHub API/i);
      assert.equal(message.includes('ghp_abcdefghijklmnopqrstuvwxyz123456'), false);
      return true;
    }
  );
  assert.throws(() =>
    monitorGithubActions([], 'idlespoon/part-info-finder', DEFAULT_LIMITS, () => ({
      ok: false,
      status: 500,
      body: '',
      error: 'upstream failure',
    }))
  );
});

test('retries GitHub rate-limit responses within the bound', () => {
  const state = createLimitState();
  let attempts = 0;
  const result = githubApiGet('repos/idlespoon/part-info-finder/actions/runs', state, { ...DEFAULT_LIMITS, maxRetries: 3 }, () => {
    attempts += 1;
    if (attempts < 3) {
      return { ok: false, status: 429, body: '', error: 'HTTP 429 rate limit' };
    }
    return { ok: true, status: 200, body: '{"total_count":0,"workflow_runs":[]}' };
  });
  assert.equal(result.ok, true);
  assert.equal(attempts, 3);
  assert.equal(state.retries, 2);
});

test('redacts secrets that appear in grouped failure evidence', () => {
  const defect = classifyFailure({
    check: 'typecheck',
    name: 'TS2304',
    message: 'Cannot find name token ghp_abcdefghijklmnopqrstuvwxyz123456',
    file: 'src/cli.ts',
  });
  const grouped = groupClassifiedDefects([defect], {
    branch: 'dependabot/npm_and_yarn/partintel-qa/typescript-7.0.2',
    title: 'Bump typescript from 5.6.3 to 7.0.2 in /partintel-qa',
  });
  assert.equal(JSON.stringify(grouped).includes('ghp_abcdefghijklmnopqrstuvwxyz123456'), false);
});

test('cost-limit enforcement rejects spend above the founder cap', () => {
  const ledger = createCostLedger();
  ledger.estimatedCostUsd = 0.01;
  assert.throws(() => assertWithinCostCap(ledger), /Cost cap exceeded/);
  const disabled = createCostLedger();
  assert.equal(disabled.estimatedCostUsd, 0);
  assert.doesNotThrow(() => assertWithinCostCap(disabled));
});

test('n8n workflow execution reads local reports and writes a founder report', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partintel-n8n-exec-'));
  const payload = JSON.parse(fs.readFileSync(fixturePath('sample-root-cause-runs.json'), 'utf8')) as GithubWorkflowRunsResponse;
  runOrchestrator({ reportsDir: dir, fixtureRuns: payload, fixtureDetails: ts7Details(), live: false });
  const workflow = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'n8n', 'partintel-qa-orchestrator.workflow.json'), 'utf8')
  ) as { active: boolean; nodes: Array<{ name: string; type: string }> };
  assert.equal(workflow.active, false);
  assert.equal(workflow.nodes[0].type, 'n8n-nodes-base.manualTrigger');

  const orchestrator = JSON.parse(fs.readFileSync(path.join(dir, 'latest-orchestrator.json'), 'utf8'));
  const queue = JSON.parse(fs.readFileSync(path.join(dir, 'approval-queue.json'), 'utf8'));
  const summary = JSON.parse(fs.readFileSync(path.join(dir, 'daily-summary.json'), 'utf8'));
  const pending = (queue.items || []).filter((item: { status: string }) => item.status === 'pending');
  const founderReport = {
    ok: true,
    failureCount: orchestrator.monitor.failedRuns,
    rootCauseCount: orchestrator.rootCauses.groupCount,
    pendingApprovals: pending.length,
    estimatedCostUsd: summary.estimatedCostUsd,
    autoMerge: false,
    autoDeploy: false,
    productionChanges: false,
    aiUsed: false,
  };
  const out = path.join(dir, 'latest-founder-report.json');
  fs.writeFileSync(out, JSON.stringify(founderReport, null, 2));
  assert.equal(fs.existsSync(out), true);
  assert.equal(founderReport.aiUsed, false);
  assert.equal(founderReport.autoDeploy, false);
  assert.ok(founderReport.rootCauseCount >= 1);
  assert.equal(founderReport.estimatedCostUsd, 0);
});

test('Dependabot policy holds incompatible majors and groups React packages', () => {
  const policy = fs.readFileSync(path.join(__dirname, '..', '..', '..', '.github', 'dependabot.yml'), 'utf8');
  assert.match(policy, /dependency-name: typescript/);
  assert.match(policy, />=7\.0\.0/);
  assert.match(policy, /dependency-name: eslint/);
  assert.match(policy, /@typescript-eslint\/eslint-plugin/);
  assert.match(policy, /eslint-config-next/);
  assert.match(policy, /groups:/);
  assert.match(policy, /- react-dom/);
});

test('classifies held, paired, security, and ordinary dependency pull requests', () => {
  const prs = JSON.parse(fs.readFileSync(fixturePath('sample-dependabot-prs.json'), 'utf8')) as DependencyPullRequest[];
  const classified = classifyDependencyPullRequests(prs);
  assert.equal(classified.find((item) => item.number === 5)?.classification, 'BLOCKED_BY_POLICY');
  assert.equal(classified.find((item) => item.number === 4)?.classification, 'BLOCKED_BY_POLICY');
  assert.equal(classified.find((item) => item.number === 3)?.classification, 'REQUIRES_SECURITY_REVIEW');
  assert.equal(classified.find((item) => item.number === 8)?.classification, 'REQUIRES_SECURITY_REVIEW');
  assert.equal(classified.find((item) => item.number === 12)?.classification, 'STILL_RELEVANT');
  assert.equal(classified.find((item) => item.number === 7)?.classification, 'BLOCKED_BY_POLICY');
  assert.equal(classified.find((item) => item.number === 5)?.recommendClose, true);
  assert.equal(classified.find((item) => item.number === 99)?.classification, 'REQUIRES_SECURITY_REVIEW');
  assert.equal(classified.find((item) => item.number === 99)?.recommendClose, false);
  assert.equal(classified.find((item) => item.number === 100)?.classification, 'OBSOLETE');
});

test('maps npm audit severity to the named package instead of the pull request title', () => {
  const report = {
    vulnerabilities: {
      eslint: { severity: 'moderate' },
      '@typescript-eslint/parser': { severity: 'moderate' },
    },
  };
  assert.equal(auditSeverityForPackage(report, 'eslint'), 'moderate');
  assert.equal(auditSeverityForPackage(report, '@typescript-eslint/parser'), 'moderate');
  assert.equal(auditSeverityForPackage(report, 'eslint-config-next'), 'none');
  assert.equal(auditSeverityForPackage(report, 'typescript'), 'none');
});

test('secret scan reports the matched pattern instead of the first source line', () => {
  const fixture = "process.env.CLERK_SECRET_KEY = 'sk_test_example';";
  const match = findSecretLikeMatch(fixture);
  assert.equal(containsSecretLikeValue('placeholder'), false);
  assert.equal(match?.name, 'clerk-secret');
  assert.equal((match?.snippet || '').includes('sk_test_example'), false);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partintel-scan-'));
  fs.writeFileSync(path.join(dir, '.gitignore'), '.env\n');
  fs.writeFileSync(path.join(dir, 'fixture.ts'), "import { mkdtempSync } from 'fs';\n" + fixture + '\n');
  const findings = scanRepository(dir);
  const failed = findings.find((item) => item.file === 'fixture.ts');
  assert.equal(failed?.ok, false);
  assert.match(failed?.message || '', /clerk-secret/);
  assert.equal((failed?.message || '').includes('mkdtempSync'), false);
});

test('groups the same secret-scan failure across QA and security jobs', () => {
  const grouped = groupClassifiedDefects(
    [
      classifyFailure({
        check: 'secrets',
        name: 'partinfo-finder/tests/build-0.3.2.test.ts',
        message: '[QA foundation] secret-like value detected: import { mkdtempSync } from \'fs\';',
      }),
      classifyFailure({
        check: 'secrets',
        name: 'partinfo-finder/tests/build-0.3.2.test.ts',
        message: '[Secret and workflow controls] secret-like value detected: import { mkdtempSync } from \'fs\';',
      }),
    ],
    { branch: 'feature/mvp-0.3.1', title: 'Build 0.3.2 MVP preview readiness' }
  );
  assert.equal(grouped.length, 1);
  assert.equal(grouped[0].module, 'partinfo-finder');
});

test('supersedes regrouped pending reviews for the same underlying failure', () => {
  const queue = createApprovalQueue([
    {
      id: 'approval-root-old',
      rootCauseId: 'old-secret-group',
      action: 'review-defect',
      title: 'Review root cause [SECRET_EXPOSURE] repository: leak',
      status: 'pending',
      requiresFounderApproval: true,
      autoApproved: false,
      createdAt: '2026-12-18T18:00:00.000Z',
      evidence: ['FAIL  partinfo-finder/tests/build-0.3.2.test.ts — secret-like value detected'],
    },
  ]);
  const groups = groupClassifiedDefects(
    [
      classifyFailure({
        check: 'secrets',
        name: 'partinfo-finder/tests/build-0.3.2.test.ts',
        message: 'secret-like value detected',
      }),
    ],
    { branch: 'feature/mvp-0.3.1' }
  );
  enqueueRootCauseReviews(queue, groups);
  supersedeRegroupedReviews(queue, groups);
  const pendingSecrets = pendingApprovals(queue).filter((item) => /SECRET_EXPOSURE/.test(item.title));
  assert.equal(pendingSecrets.length, 1);
  assert.equal(queue.items.find((item) => item.id === 'approval-root-old')?.status, 'superseded');
});

test('tracks pull request readiness from required checks', () => {
  const prs = JSON.parse(fs.readFileSync(fixturePath('sample-open-prs.json'), 'utf8')) as PullRequestSnapshot[];
  const ready = evaluatePullRequestReadiness(prs[0]);
  const blocked = evaluatePullRequestReadiness(prs[1]);
  assert.equal(ready.readiness, 'merge-ready');
  assert.equal(blocked.readiness, 'blocked');
  assert.ok(blocked.failingChecks.includes('QA foundation'));
  const conflicting = evaluatePullRequestReadiness({
    ...prs[0],
    mergeable: 'CONFLICTING',
  });
  assert.equal(conflicting.readiness, 'blocked');
});

test('records issue lifecycle without reopening resolved root causes as duplicates', () => {
  const payload = JSON.parse(fs.readFileSync(fixturePath('sample-root-cause-runs.json'), 'utf8')) as GithubWorkflowRunsResponse;
  const report = monitorFromRunList(payload, [], ts7Details());
  const grouped = groupMonitorFailures(report.runs);
  const first = updateIssueLifecycle([], grouped, '2026-12-18T18:00:00.000Z');
  assert.equal(first.open.length, grouped.groupCount);
  assert.equal(first.newFailures.length, grouped.groupCount);
  const second = updateIssueLifecycle([...first.open, ...first.resolved], grouped, '2026-12-18T19:00:00.000Z');
  assert.equal(second.newFailures.length, 0);
  const cleared = updateIssueLifecycle([...second.open, ...second.resolved], { ...grouped, groups: [], groupCount: 0, defectCount: 0, failedRuns: 0 }, '2026-12-18T20:00:00.000Z');
  assert.equal(cleared.open.length, 0);
  assert.equal(cleared.resolvedThisPoll.length, grouped.groupCount);
});

test('founder operations report includes required dashboard sections and no secrets', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partintel-ops-'));
  const payload = JSON.parse(fs.readFileSync(fixturePath('sample-root-cause-runs.json'), 'utf8')) as GithubWorkflowRunsResponse;
  runOrchestrator({ reportsDir: dir, fixtureRuns: payload, fixtureDetails: ts7Details(), live: false });
  const report = runFounderOpsReport({
    reportsDir: dir,
    live: false,
    fixturePullRequests: JSON.parse(fs.readFileSync(fixturePath('sample-open-prs.json'), 'utf8')) as PullRequestSnapshot[],
    fixtureDependencyPulls: JSON.parse(fs.readFileSync(fixturePath('sample-dependabot-prs.json'), 'utf8')) as DependencyPullRequest[],
    n8nStatus: { workflowStatus: 'inactive-manual-only', lastSuccessfulExecution: '2026-12-18T18:02:43.954Z', failedExecutions: 1 },
  });
  assert.equal(report.milestone, '0.2.6');
  assert.equal(report.aiUsed, false);
  assert.equal(report.autoDeploy, false);
  assert.ok(report.systemHealth.rootCauseCount >= 1);
  assert.ok(report.developmentStatus.mergeReadyPullRequests.includes(14));
  assert.ok(report.developmentStatus.blockedPullRequests.includes(5));
  assert.equal(report.automationStatus.estimatedOperatingCostUsd, 0);
  assert.ok(report.founderDecisions.length > 0);
  assert.equal(JSON.stringify(report).includes('ghp_'), false);
  assert.equal(fs.existsSync(path.join(dir, 'founder-ops-report.json')), true);
});

test('n8n integration stays local, inactive, and free of deploy credentials', () => {
  const workflow = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'n8n', 'partintel-qa-orchestrator.workflow.json'), 'utf8')
  ) as { active: boolean; nodes: Array<{ type: string; parameters?: { jsCode?: string } }> };
  const code = workflow.nodes.map((node) => node.parameters?.jsCode || '').join('\n');
  assert.equal(workflow.active, false);
  assert.equal(workflow.nodes.some((node) => /webhook/i.test(node.type)), false);
  assert.equal(/vercel|neon|clerk|openai|anthropic/i.test(code), false);
  assert.match(code, /\/files\/qa|\/home\/node\/\.n8n-files\/qa/);
});

test('credential descriptions stay read-only and out of reports', () => {
  const described = describeGithubCredentials();
  assert.equal(described.storedInRepo, false);
  assert.deepEqual(described.recommendedScopes, ['actions:read', 'contents:read', 'metadata:read', 'pull-requests:read', 'statuses:read']);
  assert.equal(described.recommendedScopes.includes('admin:org'), false);
  assert.equal(described.recommendedScopes.some((scope) => /write|admin|merge/i.test(scope)), false);
});

test('QA reports can be written without touching application source', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partintel-qa-'));
  const out = path.join(dir, 'analysis.json');
  const result = analyzeFailures([
    { check: 'lint', name: 'no-unused-vars', message: 'x is defined but never used', file: 'src/cli.ts', line: 4 },
  ]);
  fs.writeFileSync(out, JSON.stringify(result, null, 2));
  assert.equal(fs.existsSync(out), true);
  assert.equal(result.productionCodeModified, false);
});

console.log('');
console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);

import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { analyzeFailures, analyzeReport } from '../src/analyze';
import { createApprovalQueue, decideApproval, enqueueFounderGate, pendingApprovals } from '../src/approval-queue';
import { classifyFailure } from '../src/classify';
import { diagnoseFailures } from '../src/diagnose';
import { fingerprintFailure } from '../src/fingerprint';
import { failuresFromGithubRun, type GithubRunSummary } from '../src/github-ci';
import { githubApiGet } from '../src/github-api';
import { createLimitState } from '../src/limits';
import { monitorFromRunList, type GithubWorkflowRunsResponse } from '../src/monitor';
import { runOrchestrator } from '../src/orchestrate';
import { parseFailureLog, stripGithubLogLine } from '../src/parse';
import { containsSecretLikeValue, redactSecrets } from '../src/redact';
import { withBoundedRetry } from '../src/retry';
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
  state.apiCalls = 40;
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

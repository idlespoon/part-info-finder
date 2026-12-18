import fs from 'fs';
import path from 'path';
import { analyzeFailures, analyzeReport } from './analyze';
import { decideApproval, pendingApprovals, type ApprovalQueue } from './approval-queue';
import { diagnoseFailures } from './diagnose';
import { collectFailedGithubRuns, failuresFromGithubRun, fetchFailedRunLog, type GithubRunSummary } from './github-ci';
import { runLocalCi, writeLocalCiReport } from './local-ci';
import { runFounderOpsReport } from './ops-report';
import { runOrchestrator } from './orchestrate';
import type { DependencyPullRequest } from './dependency-policy';
import type { PullRequestSnapshot } from './pr-readiness';
import { failuresFromReport, parseFailureLog } from './parse';
import { scanRepository } from './security-scan';
import { requiredChecksPresent, validateWorkflowDirectory } from './workflow-validate';
import type { CheckName, CiReport, KnownIssue } from './types';
import type { GithubWorkflowRunsResponse } from './monitor';

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

function workspaceRoot(): string {
  return path.resolve(__dirname, '..', '..', '..');
}

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

function writeJson(filePath: string, value: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

function analyzeCommand(): number {
  const reportPath = argValue('--report');
  const logPath = argValue('--log');
  const knownPath = argValue('--known');
  const outPath = argValue('--out') || path.join(workspaceRoot(), 'partintel-qa', 'reports', 'latest-qa.json');
  const known = knownPath && fs.existsSync(knownPath) ? readJson<KnownIssue[]>(knownPath) : [];

  let result;
  if (reportPath) {
    result = analyzeReport(readJson<CiReport>(reportPath), known);
  } else if (logPath) {
    const check = (argValue('--check') || 'unknown') as CheckName;
    result = analyzeFailures(parseFailureLog(check, fs.readFileSync(logPath, 'utf8')), known);
  } else {
    console.error('Usage: analyze --report <ci.json> | --log <file> [--check unit] [--known issues.json] [--out result.json]');
    return 2;
  }

  writeJson(outPath, result);
  console.log(`QA analysis written to ${outPath}`);
  console.log(`Defects: ${result.defects.length}; duplicates: ${result.duplicates.length}; approvals: ${result.founderApprovalsRequired.length}`);
  console.log('Production code modified: false');
  return result.defects.length > 0 ? 1 : 0;
}

function validateCiCommand(): number {
  const dir = path.join(workspaceRoot(), '.github', 'workflows');
  const findings = [...validateWorkflowDirectory(dir), ...requiredChecksPresent(dir)];
  for (const finding of findings) {
    console.log(`${finding.ok ? 'PASS' : 'FAIL'}  ${finding.file} — ${finding.message}`);
  }
  return findings.some((finding) => !finding.ok) ? 1 : 0;
}

function securityScanCommand(): number {
  const findings = scanRepository(workspaceRoot());
  for (const finding of findings) {
    console.log(`${finding.ok ? 'PASS' : 'FAIL'}  ${finding.file} — ${finding.message}`);
  }
  const outPath = path.join(workspaceRoot(), 'partintel-qa', 'reports', 'latest-security.json');
  writeJson(outPath, { generatedAt: new Date().toISOString(), findings, productionChanges: false });
  return findings.some((finding) => !finding.ok) ? 1 : 0;
}

function localCiCommand(): number {
  const report = runLocalCi();
  for (const check of report.checks) {
    console.log(`${check.ok ? 'PASS' : 'FAIL'}  ${check.name}`);
  }
  const webPresent = ['partinfo-finder', 'apps/web', 'web'].some((candidate) => {
    const dir = path.join(workspaceRoot(), candidate);
    const pkg = path.join(dir, 'package.json');
    const hasSource = ['app', 'src/app', 'pages', 'src/pages'].some((relative) =>
      fs.existsSync(path.join(dir, relative))
    );
    return fs.existsSync(pkg) && /"next"\s*:/.test(fs.readFileSync(pkg, 'utf8')) && hasSource;
  });
  if (!webPresent) {
    console.log('SKIP  Next.js application source is not present in this workspace');
  }
  const reportPath = writeLocalCiReport(report);
  console.log(`CI report: ${reportPath}`);
  if (report.failures.length > 0) {
    console.log('QA analysis written to partintel-qa/reports/latest-qa.json');
    return 1;
  }
  console.log('Local CI completed with no failed checks.');
  return 0;
}

function knownIssues(): KnownIssue[] {
  const knownPath = argValue('--known');
  return knownPath && fs.existsSync(knownPath) ? readJson<KnownIssue[]>(knownPath) : [];
}

function diagnoseCommand(): number {
  const reportPath = argValue('--report');
  const githubRunPath = argValue('--github-run');
  const logPath = argValue('--log');
  const outPath = argValue('--out') || path.join(workspaceRoot(), 'partintel-qa', 'reports', 'latest-diagnosis.json');
  const known = knownIssues();

  let report;
  if (reportPath) {
    const ciReport = readJson<CiReport>(reportPath);
    report = diagnoseFailures(failuresFromReport(ciReport), known, 'ci-report');
  } else if (githubRunPath) {
    const run = readJson<GithubRunSummary>(githubRunPath);
    const log = logPath && fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
    report = diagnoseFailures(failuresFromGithubRun(run, log), known, 'github-run', { branch: run.headBranch });
  } else if (logPath) {
    const check = (argValue('--check') || 'unknown') as CheckName;
    report = diagnoseFailures(parseFailureLog(check, fs.readFileSync(logPath, 'utf8')), known, 'log');
  } else {
    console.error('Usage: diagnose --report <ci.json> | --github-run <run.json> [--log failed.log] | --log <file> [--check unit] [--known issues.json] [--out result.json]');
    return 2;
  }

  writeJson(outPath, report);
  console.log(`Diagnosis written to ${outPath}`);
  console.log(`Defects: ${report.defects.length}; duplicates: ${report.duplicates.length}; tasks: ${report.developmentTasks.length}`);
  console.log('AI used: false');
  console.log('Production code modified: false');
  console.log('Auto-fix allowed: false');
  return report.defects.length > 0 ? 1 : 0;
}

function collectCiCommand(): number {
  const repo = argValue('--repo') || 'idlespoon/part-info-finder';
  const collected = collectFailedGithubRuns(repo);
  if (!collected.ok) {
    console.error(collected.error || 'Unable to collect GitHub Actions failures');
    return 2;
  }

  const diagnosed = collected.runs.map((run) => {
    const logResult = run.databaseId ? fetchFailedRunLog(run.databaseId, repo) : { ok: false, log: '' };
    const diagnosis = diagnoseFailures(failuresFromGithubRun(run, logResult.log), [], 'github-run', {
      branch: run.headBranch,
    });
    return {
      runId: run.databaseId,
      title: run.displayTitle,
      branch: run.headBranch,
      conclusion: run.conclusion,
      logRetrieved: logResult.ok,
      diagnosis,
    };
  });

  const outPath = argValue('--out') || path.join(workspaceRoot(), 'partintel-qa', 'reports', 'latest-github-diagnosis.json');
  writeJson(outPath, {
    generatedAt: new Date().toISOString(),
    repo,
    failedRuns: diagnosed.length,
    aiUsed: false,
    productionCodeModified: false,
    autoMerge: false,
    autoDeploy: false,
    runs: diagnosed,
  });
  console.log(`Collected ${diagnosed.length} failed GitHub Actions runs`);
  console.log(`Diagnosis written to ${outPath}`);
  console.log('No issues were opened. No code was modified.');
  return diagnosed.length > 0 ? 1 : 0;
}

function reportsDir(): string {
  return path.join(workspaceRoot(), 'partintel-qa', 'reports');
}

function n8nFilesDir(): string {
  return path.join(workspaceRoot(), 'partintel-automation', 'local-files', 'qa');
}

function orchestrateCommand(): number {
  const fixturePath = argValue('--fixture');
  const known = knownIssues();
  const result = runOrchestrator({
    reportsDir: reportsDir(),
    n8nFilesDir: n8nFilesDir(),
    known,
    live: !fixturePath,
    fixtureRuns: fixturePath ? readJson<GithubWorkflowRunsResponse>(fixturePath) : undefined,
  });
  console.log(`Orchestrator report written to ${path.join(reportsDir(), 'latest-orchestrator.json')}`);
  console.log(`Runs inspected: ${result.monitor.runsInspected}; failed: ${result.monitor.failedRuns}`);
  console.log(`Root causes: ${result.rootCauses.groupCount} from ${result.rootCauses.defectCount} defects`);
  console.log(`Pending approvals: ${pendingApprovals(result.queue).length}`);
  console.log(`Estimated cost USD: ${result.costs.estimatedCostUsd}`);
  console.log('AI used: false');
  console.log('Production code modified: false');
  console.log('Auto-merge: false');
  console.log('Auto-deploy: false');
  return result.monitor.failedRuns > 0 ? 1 : 0;
}

function queueCommand(): number {
  const queuePath = path.join(reportsDir(), 'approval-queue.json');
  if (!fs.existsSync(queuePath)) {
    console.error('Approval queue not found. Run orchestrate first.');
    return 2;
  }
  const queue = readJson<ApprovalQueue>(queuePath);
  const pending = pendingApprovals(queue);
  console.log(`Pending approvals: ${pending.length}`);
  for (const item of pending) {
    console.log(`${item.id}  ${item.action}  ${item.title}`);
  }
  return 0;
}

function approveCommand(): number {
  const id = argValue('--id');
  const decision = argValue('--decision');
  const founderApproval = process.argv.includes('--founder-approval');
  if (!id || (decision !== 'approved' && decision !== 'rejected')) {
    console.error('Usage: approve --id <id> --decision approved|rejected --founder-approval');
    return 2;
  }
  const queuePath = path.join(reportsDir(), 'approval-queue.json');
  const queue = readJson<ApprovalQueue>(queuePath);
  try {
    decideApproval(queue, id, decision, founderApproval, argValue('--note') || '');
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 2;
  }
  writeJson(queuePath, queue);
  writeJson(path.join(n8nFilesDir(), 'approval-queue.json'), queue);
  console.log(`Approval ${id} marked ${decision}. No code was modified.`);
  return 0;
}

function readN8nStatus(): {
  workflowStatus: string;
  lastSuccessfulExecution: string | null;
  failedExecutions: number | null;
} {
  const statusPath = path.join(reportsDir(), 'n8n-status.json');
  if (!fs.existsSync(statusPath)) {
    return {
      workflowStatus: 'inactive-manual-only',
      lastSuccessfulExecution: null,
      failedExecutions: null,
    };
  }
  return readJson(statusPath);
}

function opsReportCommand(): number {
  const fixturePrs = argValue('--fixture-prs');
  const fixtureDeps = argValue('--fixture-deps');
  try {
    const report = runFounderOpsReport({
      reportsDir: reportsDir(),
      n8nFilesDir: n8nFilesDir(),
      live: !fixturePrs,
      fixturePullRequests: fixturePrs ? readJson<PullRequestSnapshot[]>(fixturePrs) : undefined,
      fixtureDependencyPulls: fixtureDeps ? readJson<DependencyPullRequest[]>(fixtureDeps) : undefined,
      n8nStatus: readN8nStatus(),
    });
    console.log(`Founder operations report written to ${path.join(reportsDir(), 'founder-ops-report.json')}`);
    console.log(`Active failures: ${report.systemHealth.activeFailures}`);
    console.log(`Merge-ready PRs: ${report.developmentStatus.mergeReadyPullRequests.join(', ') || 'none'}`);
    console.log(`Estimated cost USD: ${report.automationStatus.estimatedOperatingCostUsd}`);
    console.log('AI used: false');
    console.log('Production code modified: false');
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 2;
  }
}

function dailySummaryCommand(): number {
  const summaryPath = path.join(reportsDir(), 'daily-summary.json');
  if (!fs.existsSync(summaryPath)) {
    console.error('Daily summary not found. Run orchestrate first.');
    return 2;
  }
  const summary = readJson<{ date: string; failedRuns: number; pendingApprovals: number; estimatedCostUsd: number }>(summaryPath);
  console.log(`Daily summary ${summary.date}`);
  console.log(`Failed runs: ${summary.failedRuns}`);
  console.log(`Pending approvals: ${summary.pendingApprovals}`);
  console.log(`Estimated cost USD: ${summary.estimatedCostUsd}`);
  return 0;
}

const command = process.argv[2];
let code = 2;
if (command === 'analyze') code = analyzeCommand();
else if (command === 'validate-ci') code = validateCiCommand();
else if (command === 'security-scan') code = securityScanCommand();
else if (command === 'local-ci') code = localCiCommand();
else if (command === 'diagnose') code = diagnoseCommand();
else if (command === 'collect-ci') code = collectCiCommand();
else if (command === 'orchestrate') code = orchestrateCommand();
else if (command === 'queue') code = queueCommand();
else if (command === 'approve') code = approveCommand();
else if (command === 'daily-summary') code = dailySummaryCommand();
else if (command === 'ops-report') code = opsReportCommand();
else {
  console.error('Commands: analyze | validate-ci | security-scan | local-ci | diagnose | collect-ci | orchestrate | queue | approve | daily-summary | ops-report');
}
process.exit(code);

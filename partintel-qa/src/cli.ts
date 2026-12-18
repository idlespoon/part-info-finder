import fs from 'fs';
import path from 'path';
import { analyzeFailures, analyzeReport } from './analyze';
import { runLocalCi, writeLocalCiReport } from './local-ci';
import { parseFailureLog } from './parse';
import { scanRepository } from './security-scan';
import { requiredChecksPresent, validateWorkflowDirectory } from './workflow-validate';
import type { CheckName, CiReport, KnownIssue } from './types';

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

const command = process.argv[2];
let code = 2;
if (command === 'analyze') code = analyzeCommand();
else if (command === 'validate-ci') code = validateCiCommand();
else if (command === 'security-scan') code = securityScanCommand();
else if (command === 'local-ci') code = localCiCommand();
else {
  console.error('Commands: analyze | validate-ci | security-scan | local-ci');
}
process.exit(code);

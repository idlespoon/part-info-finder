import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { analyzeReport } from './analyze';
import type { CheckName, CiCheckResult, CiReport, FailureEvent } from './types';

function workspaceRoot(): string {
  return path.resolve(__dirname, '..', '..', '..');
}

function runCheck(name: CheckName, command: string, cwd: string): CiCheckResult {
  const started = Date.now();
  const result = spawnSync(command, {
    cwd,
    shell: true,
    encoding: 'utf8',
    env: process.env,
  });
  const exitCode = result.status === null ? 1 : result.status;
  return {
    name,
    command,
    ok: exitCode === 0,
    exitCode,
    durationMs: Date.now() - started,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
  };
}

function hasNextSource(dir: string): boolean {
  return ['app', 'src/app', 'pages', 'src/pages'].some((relative) => fs.existsSync(path.join(dir, relative)));
}

function detectWebApp(root: string): string | null {
  const candidates = ['partinfo-finder', 'apps/web', 'web'];
  for (const candidate of candidates) {
    const dir = path.join(root, candidate);
    const pkgPath = path.join(dir, 'package.json');
    if (!fs.existsSync(pkgPath)) continue;
    const pkg = fs.readFileSync(pkgPath, 'utf8');
    if (/"next"\s*:/.test(pkg) && hasNextSource(dir)) return dir;
  }
  return null;
}

export function runLocalCi(): CiReport {
  const root = workspaceRoot();
  const qa = path.join(root, 'partintel-qa');
  const automation = path.join(root, 'partintel-automation');
  const checks: CiCheckResult[] = [];

  const installCommand = fs.existsSync(path.join(qa, 'package-lock.json')) ? 'npm ci' : 'npm install';
  checks.push(runCheck('install', installCommand, qa));
  checks.push(runCheck('typecheck', 'npm run typecheck', qa));
  checks.push(runCheck('lint', 'npm run lint', qa));
  checks.push(runCheck('unit', 'npm test', qa));
  checks.push(runCheck('build', 'npm run build', qa));
  checks.push(runCheck('workflow', 'npm run ci:validate', qa));
  checks.push(runCheck('secrets', 'npm run security:scan', qa));
  checks.push(runCheck('security', 'npm audit --audit-level=high', qa));
  if (fs.existsSync(path.join(automation, 'package-lock.json'))) {
    checks.push(runCheck('install', 'npm ci', automation));
  } else if (fs.existsSync(path.join(automation, 'package.json'))) {
    checks.push(runCheck('install', 'npm install', automation));
  }
  checks.push(runCheck('automation', 'node tests/run-tests.js', automation));
  if (fs.existsSync(path.join(automation, 'package.json'))) {
    checks.push(runCheck('security', 'npm audit --audit-level=high', automation));
  }

  const webDir = detectWebApp(root);
  if (webDir) {
    const webInstall = fs.existsSync(path.join(webDir, 'node_modules'))
      ? 'npm install'
      : fs.existsSync(path.join(webDir, 'package-lock.json'))
        ? 'npm ci'
        : 'npm install';
    checks.push(runCheck('install', webInstall, webDir));
    checks.push(runCheck('typecheck', 'npm run typecheck', webDir));
    checks.push(runCheck('lint', 'npm run lint --if-present', webDir));
    checks.push(runCheck('unit', 'npm test --if-present', webDir));
    checks.push(runCheck('build', 'npm run build', webDir));
    checks.push(runCheck('security', 'npm audit --audit-level=high', webDir));
  }

  const failures: FailureEvent[] = checks
    .filter((check) => !check.ok)
    .map((check) => ({
      check: check.name,
      name: `${check.name} failed`,
      message: `${check.stdout}\n${check.stderr}`.trim().slice(0, 2000),
    }));

  return {
    generatedAt: new Date().toISOString(),
    project: 'PartIntel',
    milestone: '0.2.2',
    gitRemoteVerified: false,
    productionChanges: false,
    nodeVersion: process.version,
    platform: process.platform,
    checks,
    failures,
  };
}

export function writeLocalCiReport(report: CiReport): string {
  const reportDir = path.join(workspaceRoot(), 'partintel-qa', 'reports');
  fs.mkdirSync(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, 'latest-ci.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  if (report.failures.length > 0) {
    const analysis = analyzeReport(report);
    fs.writeFileSync(path.join(reportDir, 'latest-qa.json'), JSON.stringify(analysis, null, 2) + '\n', 'utf8');
  }
  return reportPath;
}

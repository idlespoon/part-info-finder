import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';

export type AuditSeverity = 'none' | 'low' | 'moderate' | 'high' | 'critical';

interface AuditVulnerability {
  severity?: string;
}

export interface AuditReport {
  vulnerabilities?: Record<string, AuditVulnerability>;
}

const SEVERITY_RANK: Record<AuditSeverity, number> = {
  none: 0,
  low: 1,
  moderate: 2,
  high: 3,
  critical: 4,
};

function normalizeSeverity(value: string | undefined): AuditSeverity {
  const severity = (value || '').toLowerCase();
  if (severity === 'low' || severity === 'moderate' || severity === 'high' || severity === 'critical') {
    return severity;
  }
  return 'none';
}

function packageKeys(packageName: string): string[] {
  const normalized = packageName.replace(/^@/, '').toLowerCase();
  const keys = [packageName.toLowerCase(), normalized];
  if (normalized.startsWith('typescript-eslint')) {
    keys.push('@typescript-eslint/parser', '@typescript-eslint/eslint-plugin', 'typescript-eslint');
  }
  return [...new Set(keys)];
}

export function auditSeverityForPackage(report: AuditReport, packageName: string): AuditSeverity {
  const vulnerabilities = report.vulnerabilities || {};
  const keys = packageKeys(packageName);
  let highest: AuditSeverity = 'none';
  for (const [name, finding] of Object.entries(vulnerabilities)) {
    const lower = name.toLowerCase();
    if (!keys.some((key) => lower === key || lower.endsWith('/' + key) || key.endsWith(lower))) {
      continue;
    }
    const severity = normalizeSeverity(finding.severity);
    if (SEVERITY_RANK[severity] > SEVERITY_RANK[highest]) highest = severity;
  }
  return highest;
}

export function directoryForDependencyTitle(title: string): 'partintel-qa' | 'partinfo-finder' | null {
  if (/in \/partintel-qa\b/i.test(title)) return 'partintel-qa';
  if (/in \/partinfo-finder\b/i.test(title)) return 'partinfo-finder';
  return null;
}

export function readNpmAudit(directory: string): AuditReport | null {
  if (!fs.existsSync(path.join(directory, 'package.json'))) return null;
  const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const result = spawnSync(npmBin, ['audit', '--json'], {
    cwd: directory,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 10 * 1024 * 1024,
  });
  const raw = (result.stdout || result.stderr || '').trim();
  const jsonStart = raw.indexOf('{');
  if (jsonStart === -1) return null;
  try {
    return JSON.parse(raw.slice(jsonStart)) as AuditReport;
  } catch {
    return null;
  }
}

export function liveAuditSeverityForTitle(
  title: string,
  workspaceRoot: string,
  cache: Map<string, AuditReport | null> = new Map()
): AuditSeverity | undefined {
  const directoryName = directoryForDependencyTitle(title);
  if (!directoryName) return undefined;
  if (!cache.has(directoryName)) {
    cache.set(directoryName, readNpmAudit(path.join(workspaceRoot, directoryName)));
  }
  const report = cache.get(directoryName);
  if (!report) return undefined;
  const bump = title.match(/Bump (.+?) from /i);
  return auditSeverityForPackage(report, bump ? bump[1] : title);
}

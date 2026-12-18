import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';

export interface WorkflowFinding {
  file: string;
  ok: boolean;
  message: string;
}

interface WorkflowDoc {
  name?: string;
  on?: unknown;
  permissions?: unknown;
  jobs?: Record<string, { steps?: Array<Record<string, unknown>>; uses?: string }>;
}

const FORBIDDEN = [
  /vercel(\s+deploy|--prod)/i,
  /peaceiris\/actions-gh-pages/i,
  /appleboy\/ssh-action/i,
  /npm publish/i,
  /gh pr merge/i,
  /git push origin main/i,
];

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

export function validateWorkflowFile(filePath: string): WorkflowFinding[] {
  const findings: WorkflowFinding[] = [];
  const relative = filePath.replace(/\\/g, '/');
  const raw = fs.readFileSync(filePath, 'utf8');
  const doc = yaml.load(raw) as WorkflowDoc;
  const permissions = asRecord(doc.permissions);
  const jobs = doc.jobs || {};

  if (permissions.contents && permissions.contents !== 'read') {
    findings.push({ file: relative, ok: false, message: 'contents permission must be read' });
  } else if (!permissions.contents) {
    findings.push({ file: relative, ok: false, message: 'workflow must set permissions.contents: read' });
  } else {
    findings.push({ file: relative, ok: true, message: 'least-privilege contents: read is set' });
  }

  const jobNames = Object.keys(jobs);
  if (jobNames.length === 0) {
    findings.push({ file: relative, ok: false, message: 'workflow has no jobs' });
  }

  const serialized = JSON.stringify(doc);
  for (const pattern of FORBIDDEN) {
    if (pattern.test(raw) || pattern.test(serialized)) {
      findings.push({
        file: relative,
        ok: false,
        message: `forbidden autonomous deploy/merge pattern: ${pattern}`,
      });
    }
  }

  if (/secrets\.(NEON|DATABASE_URL|CLERK_SECRET|CLERK_SECRET_KEY|VERCEL_TOKEN|OPENAI_API_KEY)/.test(raw)) {
    findings.push({
      file: relative,
      ok: false,
      message: 'workflow references a production or AI secret',
    });
  } else {
    findings.push({ file: relative, ok: true, message: 'no production database, Clerk, Vercel, or AI secrets referenced' });
  }

  return findings;
}

export function validateWorkflowDirectory(dir: string): WorkflowFinding[] {
  if (!fs.existsSync(dir)) {
    return [{ file: dir, ok: false, message: 'workflow directory is missing' }];
  }
  const files = fs.readdirSync(dir).filter((name) => name.endsWith('.yml') || name.endsWith('.yaml'));
  if (files.length === 0) {
    return [{ file: dir, ok: false, message: 'no workflow YAML files found' }];
  }
  return files.flatMap((name) => validateWorkflowFile(path.join(dir, name)));
}

export function requiredChecksPresent(dir: string): WorkflowFinding[] {
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((name) => name.endsWith('.yml') || name.endsWith('.yaml'))
    : [];
  const blob = files.map((name) => fs.readFileSync(path.join(dir, name), 'utf8')).join('\n');
  const required = [
    ['dependency installation', /npm ci|npm install/],
    ['type checking', /typecheck|tsc --noEmit/],
    ['linting', /npm run lint|eslint/],
    ['unit tests', /npm test|run-tests/],
    ['application build', /npm run build/],
    ['dependency security scanning', /npm audit/],
    ['secret scanning', /security:scan|secret scan/i],
    ['workflow validation', /ci:validate|Validate CI/i],
  ] as const;

  return required.map(([label, pattern]) => ({
    file: dir.replace(/\\/g, '/'),
    ok: pattern.test(blob),
    message: pattern.test(blob) ? `required check present: ${label}` : `required check missing: ${label}`,
  }));
}

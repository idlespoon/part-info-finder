import fs from 'fs';
import path from 'path';
import { findSecretLikeMatch } from './redact';

export interface SecurityFinding {
  file: string;
  ok: boolean;
  message: string;
}

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'reports', 'local-files', '.next', '.tools', '.data', 'coverage', 'out']);
const SKIP_FILES = new Set(['.env', '.env.local']);
const SCAN_EXTENSIONS = new Set(['.ts', '.js', '.json', '.yml', '.yaml', '.md', '.cjs', '.mjs', '.example']);

function walk(dir: string, files: string[] = []): string[] {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(full, files);
      continue;
    }
    if (SKIP_FILES.has(entry.name)) continue;
    files.push(full);
  }
  return files;
}

export function scanRepository(root: string): SecurityFinding[] {
  const findings: SecurityFinding[] = [];
  const files = walk(root);

  for (const file of files) {
    const ext = path.extname(file);
    const base = path.basename(file);
    if (ext === '.md') continue;
    if (!SCAN_EXTENSIONS.has(ext) && base !== '.env.example' && base !== '.gitignore') continue;
    const relative = path.relative(root, file).replace(/\\/g, '/');
    if (relative.startsWith('partintel-automation/.env')) continue;
    if (relative === 'partintel-qa/src/redact.ts') continue;
    if (relative.startsWith('partintel-qa/tests/')) continue;
    if (relative.startsWith('docs/')) continue;
    const text = fs.readFileSync(file, 'utf8');
    const match = relative.endsWith('.env.example') ? null : findSecretLikeMatch(text);
    if (match) {
      findings.push({
        file: relative,
        ok: false,
        message: `secret-like value detected (${match.name}): ${match.snippet}`,
      });
    }
  }

  const gitignore = path.join(root, '.gitignore');
  if (!fs.existsSync(gitignore) || !fs.readFileSync(gitignore, 'utf8').includes('.env')) {
    findings.push({ file: '.gitignore', ok: false, message: '.env is not ignored' });
  } else {
    findings.push({ file: '.gitignore', ok: true, message: '.env is gitignored' });
  }

  const workflowDir = path.join(root, '.github', 'workflows');
  if (fs.existsSync(workflowDir)) {
    for (const name of fs.readdirSync(workflowDir)) {
      const text = fs.readFileSync(path.join(workflowDir, name), 'utf8');
      if (/permissions:\s*\n\s*contents:\s*write/.test(text)) {
        findings.push({
          file: `.github/workflows/${name}`,
          ok: false,
          message: 'workflow requests contents: write',
        });
      }
    }
  }

  if (findings.every((item) => item.ok)) {
    findings.push({ file: '.', ok: true, message: 'no secret-like values found in scanned source files' });
  }

  return findings;
}

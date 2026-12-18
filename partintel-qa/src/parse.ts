import type { CheckName, CiReport, FailureEvent } from './types';

const FAIL_LINE = /^FAIL\s+(.+?)(?:\s+[—-]\s+|\s+-\s+)(.+)$/;
const TS_ERROR = /^(.*)\((\d+),\d+\):\s+error\s+(TS\d+:\s+.+)$/;
const ESLINT_ERROR = /^\s*(\d+):(\d+)\s+error\s+(.+?)\s+([@a-z0-9/-]+)\s*$/i;
const GITHUB_PREFIX = /^[^\t]+\t[^\t]+\t\d{4}-\d{2}-\d{2}T[^\s]+\s+(.*)$/;

export function stripGithubLogLine(line: string): string {
  const prefixed = line.match(GITHUB_PREFIX);
  let text = prefixed ? prefixed[1] : line;
  text = text.replace(/^\uFEFF/, '');
  const escapeChar = String.fromCharCode(27);
  if (text.includes(escapeChar)) {
    text = text.split(escapeChar).join('');
    text = text.replace(/\[[0-9;]*m/g, '');
  }
  text = text.replace(/^##\[(?:error|warning|group|endgroup)\]/, '');
  return text;
}

export function parseFailureLog(check: CheckName, log: string): FailureEvent[] {
  const failures: FailureEvent[] = [];
  const lines = log.split(/\r?\n/);
  let currentFile: string | undefined;

  for (const line of lines) {
    const trimmed = stripGithubLogLine(line).trim();
    if (!trimmed) continue;

    const failMatch = trimmed.match(FAIL_LINE);
    if (failMatch) {
      failures.push({
        check,
        name: failMatch[1].trim(),
        message: failMatch[2].trim(),
        raw: trimmed,
      });
      continue;
    }

    const tsMatch = trimmed.match(TS_ERROR);
    if (tsMatch) {
      failures.push({
        check: check === 'unknown' ? 'typecheck' : check,
        name: tsMatch[3].split(':')[0],
        message: tsMatch[3],
        file: tsMatch[1],
        line: Number(tsMatch[2]),
        raw: trimmed,
      });
      continue;
    }

    if (/\.(ts|tsx|js|jsx)$/.test(trimmed) && !trimmed.includes(' ')) {
      currentFile = trimmed;
      continue;
    }

    const eslintMatch = line.match(ESLINT_ERROR);
    if (eslintMatch) {
      failures.push({
        check: check === 'unknown' ? 'lint' : check,
        name: eslintMatch[4],
        message: eslintMatch[3],
        file: currentFile,
        line: Number(eslintMatch[1]),
        raw: trimmed,
      });
    }
  }

  if (failures.length === 0 && log.trim()) {
    const cleaned = log
      .split(/\r?\n/)
      .map((line) => stripGithubLogLine(line).trim())
      .filter(Boolean)
      .join('\n');
    const relevant = cleaned
      .split(/\r?\n/)
      .filter((line) =>
        /error|fail|eresolve|incompatible|unhandledrejection|cannot find|elifecycle|npm error|peer/i.test(line)
      )
      .join('\n');
    const messageSource = relevant || cleaned;
    failures.push({
      check,
      name: `${check} failed`,
      message: messageSource.slice(0, 1200),
      raw: messageSource.slice(0, 2000),
    });
  }

  return failures;
}

export function failuresFromReport(report: CiReport): FailureEvent[] {
  if (report.failures && report.failures.length > 0) {
    return report.failures;
  }
  const collected: FailureEvent[] = [];
  for (const check of report.checks) {
    if (!check.ok) {
      collected.push(...parseFailureLog(check.name, `${check.stdout}\n${check.stderr}`));
    }
  }
  return collected;
}

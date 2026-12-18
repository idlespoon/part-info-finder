const SECRET_PATTERNS: Array<{ name: string; pattern: RegExp }> = [
  { name: 'github-token', pattern: /\b(gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g },
  { name: 'aws-key', pattern: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: 'clerk-secret', pattern: /\bsk_(live|test)_[A-Za-z0-9]+\b/g },
  { name: 'generic-secret-assign', pattern: /\b(api[_-]?key|secret|token|password)\b\s*[:=]\s*['"]?([^\s'"]+)/gi },
  { name: 'postgres-url', pattern: /\bpostgres(ql)?:\/\/[^/\s'"]+@[^/\s'"]+/gi },
  { name: 'neon-url', pattern: /\b[a-z0-9.-]*neon\.tech[^\s'"]*/gi },
  { name: 'private-key', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g },
];

const PLACEHOLDER_VALUES = /^(null|undefined|true|false|none|changeme|replace[_-]?me|not-a-real-key|example|dummy|placeholder|\*+|\$?[0-9.]+)$/i;

function isPlaceholderAssignment(match: string): boolean {
  const parts = match.split(/[:=]/);
  const value = (parts[1] || '').replace(/['"]/g, '').replace(/[;,]+$/g, '').trim();
  if (!value) return true;
  if (PLACEHOLDER_VALUES.test(value)) return true;
  if (/^process\.env\.[A-Z0-9_]+$/.test(value)) return true;
  if (value.length < 12) return true;
  return false;
}

export function redactSecrets(input: string): string {
  let output = input;
  for (const item of SECRET_PATTERNS) {
    output = output.replace(item.pattern, (matched) => {
      if (item.name === 'generic-secret-assign' && isPlaceholderAssignment(matched)) {
        return matched;
      }
      return `[REDACTED:${item.name}]`;
    });
  }
  return output;
}

export interface SecretLikeMatch {
  name: string;
  snippet: string;
}

export function findSecretLikeMatch(input: string): SecretLikeMatch | null {
  for (const item of SECRET_PATTERNS) {
    item.pattern.lastIndex = 0;
    if (item.name !== 'generic-secret-assign') {
      const match = item.pattern.exec(input);
      if (match) {
        return { name: item.name, snippet: redactSecrets(match[0]).slice(0, 80) };
      }
      continue;
    }
    let match: RegExpExecArray | null;
    while ((match = item.pattern.exec(input)) !== null) {
      if (!isPlaceholderAssignment(match[0])) {
        return { name: item.name, snippet: redactSecrets(match[0]).slice(0, 80) };
      }
    }
  }
  return null;
}

export function containsSecretLikeValue(input: string): boolean {
  return findSecretLikeMatch(input) !== null;
}

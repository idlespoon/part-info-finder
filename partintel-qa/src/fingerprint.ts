import { createHash } from 'crypto';

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/\\/g, '/')
    .replace(/\b[0-9a-f]{8,}\b/g, '<id>')
    .replace(/\d+/g, '<n>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function fingerprintFailure(parts: {
  check: string;
  name: string;
  message: string;
  file?: string;
}): string {
  const material = [
    normalizeText(parts.check),
    normalizeText(parts.name),
    normalizeText(parts.file || ''),
    normalizeText(parts.message).slice(0, 240),
  ].join('|');
  return createHash('sha256').update(material).digest('hex').slice(0, 16);
}

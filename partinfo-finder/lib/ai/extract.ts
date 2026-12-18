import { normalizePartNumber } from '../catalog/normalize';

const MANUFACTURERS = [
  'SKF',
  'Baldor',
  'Gates',
  'Parker',
  'SMC',
  'Dodge',
  'Square D',
  'Timken',
  'FAG',
  'NSK',
  'Falk',
  'Dodge',
];

const CATEGORY_KEYWORDS: Array<{ category: string; words: string[] }> = [
  { category: 'bearings', words: ['bearing', 'bearings', 'pillow block', 'bushing'] },
  { category: 'motors', words: ['motor', 'motors', 'hp', 'horsepower', 'tefc'] },
  { category: 'power-transmission', words: ['belt', 'pulley', 'sheave', 'coupling', 'sprocket', 'chain'] },
  { category: 'hydraulics', words: ['hydraulic', 'hose', 'cylinder', 'pump'] },
  { category: 'pneumatics', words: ['pneumatic', 'air cylinder', 'solenoid'] },
  { category: 'electrical', words: ['breaker', 'contactor', 'relay', 'electrical', 'amperage'] },
];

const STOP_PART_TOKENS = new Set([
  'THE',
  'AND',
  'FOR',
  'WITH',
  'FROM',
  'THIS',
  'THAT',
  'PART',
  'PHOTO',
  'NEED',
  'HELP',
]);

export function extractPartNumbers(text: string): string[] {
  const matches = text.toUpperCase().match(/\b[A-Z0-9][A-Z0-9.\-\/]{2,}\b/g) || [];
  const unique = new Set<string>();
  for (const match of matches) {
    const normalized = normalizePartNumber(match);
    if (normalized.length < 3) continue;
    if (STOP_PART_TOKENS.has(normalized)) continue;
    if (!/\d/.test(normalized)) continue;
    unique.add(match.replace(/[.,;:]+$/, ''));
  }
  return [...unique];
}

export function extractManufacturers(text: string): string[] {
  const found: string[] = [];
  for (const name of MANUFACTURERS) {
    const pattern = new RegExp(`\\b${name.replace(' ', '\\s+')}\\b`, 'i');
    if (pattern.test(text)) found.push(name);
  }
  return found;
}

export function extractCategory(text: string): string | null {
  const lower = text.toLowerCase();
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.words.some((word) => lower.includes(word))) return entry.category;
  }
  return null;
}

export function extractDimensions(text: string): string[] {
  const matches =
    text.match(/\b\d+(?:\.\d+)?\s*(?:mm|cm|m|in|inch|inches|")\b/gi) || [];
  const labeled = text.match(
    /\b(?:bore|od|id|width|stroke|length|diameter)\s*[:=]?\s*\d+(?:\.\d+)?\s*(?:mm|cm|in|inch|inches|")?\b/gi
  ) || [];
  return [...new Set([...matches, ...labeled].map((item) => item.trim()))];
}

export function extractPdfText(bytes: Buffer): string {
  const raw = bytes.toString('latin1');
  const chunks: string[] = [];
  const pattern = /\((?:\\.|[^\\)]){2,}\)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(raw)) !== null) {
    const value = match[0]
      .slice(1, -1)
      .replace(/\\n/g, ' ')
      .replace(/\\r/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .trim();
    if (value) chunks.push(value);
  }
  if (chunks.length) return chunks.join(' ');
  return bytes
    .toString('utf8')
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 4000);
}

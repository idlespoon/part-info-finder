import { manufacturerKey, partKey, UNITS } from './prices';
import {
  FEEDBACK_KINDS,
  FEEDBACK_VERDICTS,
  type AccountProfile,
  type FeedbackItem,
  type FeedbackKind,
  type FeedbackVerdict,
  type MaterialCost,
} from './types';

/** Validation messages are written for the person filling in the form. */
export class FormError extends Error {}

function text(form: FormData, name: string, max: number): string | null {
  const value = form.get(name);
  if (typeof value !== 'string' || !value.trim()) return null;
  if (value.trim().length > max) throw new FormError(`Please keep that under ${max} characters.`);
  return value.trim();
}

function checked(form: FormData, name: string): boolean {
  return form.get(name) === 'on';
}

function positive(form: FormData, name: string, label: string, max: number): number {
  const value = Number(String(form.get(name) ?? '').replace(/[$,\s]/g, ''));
  if (!Number.isFinite(value) || value <= 0 || value > max) {
    throw new FormError(`Enter a ${label} greater than zero and no more than ${max.toLocaleString('en-US')}.`);
  }
  return value;
}

export function parseProfile(form: FormData, userId: string): AccountProfile {
  const displayName = text(form, 'displayName', 80);
  const isPublic = checked(form, 'isPublic');
  if (isPublic && !displayName) throw new FormError('Add a name before showing it on the site.');
  return {
    userId,
    displayName,
    company: text(form, 'company', 120),
    trade: text(form, 'trade', 80),
    region: text(form, 'region', 80),
    isPublic,
  };
}

export function parseCost(
  form: FormData,
  consentGranted: boolean,
  now = new Date()
): Omit<MaterialCost, 'id' | 'userId' | 'createdAt'> {
  const item = text(form, 'item', 160);
  if (!item) throw new FormError('Describe the material or part.');
  const unit = text(form, 'unit', 20) || '';
  if (!(UNITS as readonly string[]).includes(unit)) throw new FormError('Choose a unit.');

  const unitPrice = Math.round(positive(form, 'unitPrice', 'price', 1_000_000) * 10_000) / 10_000;
  const quantity = Math.round(positive(form, 'quantity', 'quantity', 1_000_000) * 1_000) / 1_000;
  if (unitPrice === 0 || quantity === 0) throw new FormError('That price or quantity is too small to record.');

  const purchasedOn = text(form, 'purchasedOn', 10) || '';
  const parsed = new Date(`${purchasedOn}T00:00:00Z`);
  const validDate =
    /^\d{4}-\d{2}-\d{2}$/.test(purchasedOn) &&
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().startsWith(purchasedOn);
  // One day of slack covers members whose local date is ahead of UTC.
  const latest = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (!validDate || purchasedOn < '2000-01-01' || purchasedOn > latest) {
    throw new FormError('Enter the date you bought it.');
  }

  const manufacturer = text(form, 'manufacturer', 80);
  const partNumber = text(form, 'partNumber', 80);
  return {
    item,
    manufacturer,
    partNumber,
    manufacturerKey: manufacturerKey(manufacturer),
    partKey: partKey(partNumber),
    unitPrice,
    unit,
    quantity,
    supplier: text(form, 'supplier', 120),
    region: text(form, 'region', 80),
    purchasedOn,
    shared: consentGranted && checked(form, 'shared'),
  };
}

export function parseFeedback(
  form: FormData,
  signedIn: boolean,
  partExists: (id: string) => boolean
): Pick<FeedbackItem, 'kind' | 'verdict' | 'comment' | 'partId' | 'mayPublish' | 'mayContact'> {
  const kind = text(form, 'kind', 20) as FeedbackKind | null;
  if (!kind || !FEEDBACK_KINDS.includes(kind)) throw new FormError('Choose what your feedback is about.');
  const verdict = text(form, 'verdict', 20) as FeedbackVerdict | null;
  if (verdict && !FEEDBACK_VERDICTS.includes(verdict)) throw new FormError('Choose one of the listed answers.');
  if (kind === 'part_match' && !verdict) throw new FormError('Tell us whether the part was right.');
  const comment = text(form, 'comment', 2000) || '';
  if (!comment && kind !== 'part_match') throw new FormError('Write a short comment.');
  const partId = text(form, 'partId', 80);
  if (partId && !partExists(partId)) throw new FormError('That part is no longer in the catalog.');
  return {
    kind,
    verdict: kind === 'part_match' ? verdict : null,
    comment,
    partId,
    mayPublish: Boolean(comment) && checked(form, 'mayPublish'),
    mayContact: signedIn && checked(form, 'mayContact'),
  };
}

/** Keeps only an on-site path, so a crafted link cannot send a new member elsewhere. */
export function safeNextPath(value: string | null | undefined, fallback = '/account'): string {
  if (!value) return fallback;
  try {
    const url = new URL(value, 'https://site.invalid');
    const path = `${url.pathname}${url.search}`;
    if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return fallback;
    if (path === '/' || /^\/(welcome|sign-in|sign-up)(\/|\?|$)/.test(path)) return fallback;
    return path;
  } catch {
    return fallback;
  }
}

export function welcomeUrl(next: string | null | undefined): string {
  return `/welcome?next=${encodeURIComponent(safeNextPath(next))}`;
}

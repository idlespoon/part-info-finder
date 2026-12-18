import { ALLOWED_DOCUMENT_TYPES, ALLOWED_IMAGE_TYPES, UPLOAD_LIMITS } from '../config';
import type { FileKind } from '../types';

export interface UploadCandidate {
  originalName: string;
  declaredMime: string;
  bytes: Buffer;
  kind: FileKind;
}

export interface UploadValidation {
  ok: boolean;
  mimeType?: string;
  error?: string;
}

const JPEG = Buffer.from([0xff, 0xd8, 0xff]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const PDF = Buffer.from('%PDF');

function startsWith(bytes: Buffer, signature: Buffer): boolean {
  return bytes.length >= signature.length && bytes.subarray(0, signature.length).equals(signature);
}

function detectMime(bytes: Buffer): string | null {
  if (startsWith(bytes, JPEG)) return 'image/jpeg';
  if (startsWith(bytes, PNG)) return 'image/png';
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (startsWith(bytes, PDF)) return 'application/pdf';
  const sample = bytes.subarray(0, Math.min(bytes.length, 512)).toString('utf8');
  if (sample && !sample.includes('\u0000')) return 'text/plain';
  return null;
}

export function validateUpload(candidate: UploadCandidate): UploadValidation {
  if (!candidate.bytes.length) {
    return { ok: false, error: 'Empty files are not accepted.' };
  }

  const detected = detectMime(candidate.bytes);
  if (!detected) {
    return { ok: false, error: 'File type could not be verified from contents.' };
  }

  if (candidate.kind === 'image') {
    if (!ALLOWED_IMAGE_TYPES.includes(detected as (typeof ALLOWED_IMAGE_TYPES)[number])) {
      return { ok: false, error: 'Images must be JPEG, PNG, or WebP.' };
    }
    if (candidate.bytes.length > UPLOAD_LIMITS.maxImageBytes) {
      return { ok: false, error: 'Image exceeds the maximum upload size.' };
    }
  } else {
    if (!ALLOWED_DOCUMENT_TYPES.includes(detected as (typeof ALLOWED_DOCUMENT_TYPES)[number])) {
      return { ok: false, error: 'Documents must be PDF or plain text.' };
    }
    if (candidate.bytes.length > UPLOAD_LIMITS.maxDocumentBytes) {
      return { ok: false, error: 'Document exceeds the maximum upload size.' };
    }
  }

  const declared = candidate.declaredMime.toLowerCase();
  if (declared && declared !== 'application/octet-stream' && declared !== detected) {
    return { ok: false, error: 'Declared file type does not match file contents.' };
  }

  const lowerName = candidate.originalName.toLowerCase();
  if (/\.(exe|dll|js|html|htm|svg|zip|bat|cmd|ps1)$/.test(lowerName)) {
    return { ok: false, error: 'This file extension is not allowed.' };
  }

  return { ok: true, mimeType: detected };
}

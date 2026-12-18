export const APP_NAME = 'PartIntel';

const serverlessUploadCap = process.env.VERCEL ? 4 * 1024 * 1024 : Number.POSITIVE_INFINITY;

export const UPLOAD_LIMITS = {
  maxImageBytes: Math.min(
    Number(process.env.PARTINTEL_MAX_IMAGE_BYTES || 8 * 1024 * 1024),
    serverlessUploadCap
  ),
  maxDocumentBytes: Math.min(
    Number(process.env.PARTINTEL_MAX_DOCUMENT_BYTES || 10 * 1024 * 1024),
    serverlessUploadCap
  ),
  maxFilesPerSession: Number(process.env.PARTINTEL_MAX_FILES_PER_SESSION || 5),
  identifyLimitPerHour: Number(process.env.PARTINTEL_IDENTIFY_LIMIT_PER_HOUR || 20),
};

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const ALLOWED_DOCUMENT_TYPES = ['application/pdf', 'text/plain'] as const;

export function aiMode(): 'demo' | 'paid' {
  return process.env.PARTINTEL_AI_MODE === 'paid' ? 'paid' : 'demo';
}

export function paidAiAuthorized(): boolean {
  return process.env.PARTINTEL_PAID_AI_AUTHORIZED === 'true';
}

export function clerkConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY
  );
}

export function databaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function privateStoreDir(): string {
  return process.env.PARTINTEL_PRIVATE_STORE_DIR || '.data';
}

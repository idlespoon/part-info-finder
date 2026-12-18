import { createHash, randomUUID } from 'crypto';
import { canAccessStoredFile } from '../auth/access';
import { databaseConfigured } from '../config';
import type {
  AppUserRecord,
  IdentifySession,
  ReferralRecord,
  RfqRecord,
  StoredFile,
  SupplierApplicationRecord,
  UsageRecord,
  UserRole,
} from '../types';
import {
  dbGetAppUser,
  dbGetRfq,
  dbGetSession,
  dbGetStoredFile,
  dbListRfqs,
  dbReadStoredFileBytes,
  dbSaveReferral,
  dbSaveRfq,
  dbSaveSession,
  dbSaveSupplierApplication,
  dbSaveUploadedFile,
  dbSaveUsage,
  dbUpsertAppUser,
} from './db-store';
import {
  getRfq as localGetRfq,
  getSession as localGetSession,
  getStoredFile as localGetStoredFile,
  listRfqs as localListRfqs,
  readStoredFileBytes as localReadStoredFileBytes,
  saveReferral as localSaveReferral,
  saveRfq as localSaveRfq,
  saveSession as localSaveSession,
  saveUploadedFile as localSaveUploadedFile,
  saveUsage as localSaveUsage,
} from './local-store';

const memoryUsers = new Map<string, AppUserRecord>();
const memoryApplications: SupplierApplicationRecord[] = [];

export function persistenceMode(): 'neon' | 'local' {
  return databaseConfigured() ? 'neon' : 'local';
}

export async function saveSession(session: IdentifySession): Promise<IdentifySession> {
  if (databaseConfigured()) return dbSaveSession(session);
  return localSaveSession(session);
}

export async function getSession(id: string): Promise<IdentifySession | undefined> {
  if (databaseConfigured()) return dbGetSession(id);
  return localGetSession(id);
}

export async function saveUploadedFile(input: {
  sessionId: string;
  ownerKey: string;
  originalName: string;
  mimeType: string;
  kind: StoredFile['kind'];
  bytes: Buffer;
  clerkUserId?: string | null;
}): Promise<StoredFile> {
  if (!databaseConfigured()) {
    return localSaveUploadedFile({
      sessionId: input.sessionId,
      ownerKey: input.ownerKey,
      clerkUserId: input.clerkUserId || null,
      originalName: input.originalName,
      mimeType: input.mimeType,
      kind: input.kind,
      bytes: input.bytes,
    });
  }
  const record: StoredFile = {
    id: randomUUID(),
    sessionId: input.sessionId,
    ownerKey: input.ownerKey,
    clerkUserId: input.clerkUserId || null,
    originalName: input.originalName,
    mimeType: input.mimeType,
    kind: input.kind,
    sizeBytes: input.bytes.length,
    sha256: createHash('sha256').update(input.bytes).digest('hex'),
    storagePath: `neon:${randomUUID()}`,
    createdAt: new Date().toISOString(),
  };
  return dbSaveUploadedFile(record, input.bytes, input.clerkUserId || null);
}

export async function getStoredFile(id: string): Promise<StoredFile | undefined> {
  if (databaseConfigured()) return dbGetStoredFile(id);
  return localGetStoredFile(id);
}

export async function readStoredFileBytes(file: StoredFile): Promise<Buffer> {
  if (databaseConfigured()) return dbReadStoredFileBytes(file);
  return localReadStoredFileBytes(file);
}

export async function saveUsage(record: UsageRecord): Promise<void> {
  if (databaseConfigured()) {
    await dbSaveUsage(record);
    return;
  }
  localSaveUsage(record);
}

export async function saveRfq(record: RfqRecord): Promise<RfqRecord> {
  if (databaseConfigured()) return dbSaveRfq(record);
  return localSaveRfq(record);
}

export async function getRfq(id: string): Promise<RfqRecord | undefined> {
  if (databaseConfigured()) return dbGetRfq(id);
  return localGetRfq(id);
}

export async function listRfqs(ownerKey?: string): Promise<RfqRecord[]> {
  if (databaseConfigured()) {
    const rows = await dbListRfqs();
    return ownerKey ? rows.filter((rfq) => rfq.ownerKey === ownerKey) : rows;
  }
  return ownerKey ? localListRfqs(ownerKey) : localListRfqs(ownerKey || '');
}

export async function saveReferral(record: ReferralRecord): Promise<ReferralRecord> {
  if (databaseConfigured()) return dbSaveReferral(record);
  return localSaveReferral(record);
}

export async function saveSupplierApplication(
  record: SupplierApplicationRecord
): Promise<SupplierApplicationRecord> {
  if (databaseConfigured()) return dbSaveSupplierApplication(record);
  memoryApplications.push(record);
  return record;
}

export async function upsertAppUser(input: {
  clerkUserId: string;
  email: string | null;
  displayName?: string | null;
  role?: UserRole;
}): Promise<AppUserRecord> {
  if (databaseConfigured()) return dbUpsertAppUser(input);
  const existing = memoryUsers.get(input.clerkUserId);
  const now = new Date().toISOString();
  const record: AppUserRecord = existing
    ? { ...existing, email: input.email, displayName: input.displayName ?? existing.displayName, updatedAt: now }
    : {
        id: randomUUID(),
        clerkUserId: input.clerkUserId,
        email: input.email,
        displayName: input.displayName || null,
        role: input.role || 'buyer',
        companyName: null,
        createdAt: now,
        updatedAt: now,
      };
  memoryUsers.set(input.clerkUserId, record);
  return record;
}

export async function getAppUser(clerkUserId: string): Promise<AppUserRecord | undefined> {
  if (databaseConfigured()) return dbGetAppUser(clerkUserId);
  return memoryUsers.get(clerkUserId);
}

export function canAccessFile(
  file: StoredFile,
  ownerKey: string | null,
  clerkUserId: string | null = null
): boolean {
  return canAccessStoredFile(file, ownerKey, clerkUserId);
}

import { eq } from 'drizzle-orm';
import { getDb } from '../db/client';
import {
  aiUsageEvents,
  appUsers,
  identifySessions,
  referralEvents,
  rfqs,
  supplierApplications,
  uploadedFiles,
} from '../db/schema';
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

function requireDb() {
  const db = getDb();
  if (!db) {
    throw new Error('Database persistence is not configured.');
  }
  return db;
}

function asIso(value: Date | string | null | undefined): string {
  if (!value) return new Date().toISOString();
  return value instanceof Date ? value.toISOString() : value;
}

export async function dbSaveSession(session: IdentifySession): Promise<IdentifySession> {
  const db = requireDb();
  await db
    .insert(identifySessions)
    .values({
      id: session.id,
      ownerKey: session.ownerKey,
      clerkUserId: session.clerkUserId || null,
      status: session.status,
      input: session.input,
      interpretation: session.interpretation,
      payload: session,
      createdAt: new Date(session.createdAt),
      updatedAt: new Date(session.updatedAt),
    })
    .onConflictDoUpdate({
      target: identifySessions.id,
      set: {
        ownerKey: session.ownerKey,
        clerkUserId: session.clerkUserId || null,
        status: session.status,
        input: session.input,
        interpretation: session.interpretation,
        payload: session,
        updatedAt: new Date(session.updatedAt),
      },
    });
  return session;
}

export async function dbGetSession(id: string): Promise<IdentifySession | undefined> {
  const db = requireDb();
  const rows = await db.select().from(identifySessions).where(eq(identifySessions.id, id)).limit(1);
  const row = rows[0];
  if (!row) return undefined;
  if (row.payload) return row.payload as IdentifySession;
  return {
    id: row.id,
    ownerKey: row.ownerKey,
    clerkUserId: row.clerkUserId,
    createdAt: asIso(row.createdAt),
    updatedAt: asIso(row.updatedAt),
    input: (row.input || {}) as IdentifySession['input'],
    interpretation: (row.interpretation || null) as IdentifySession['interpretation'],
    questions: [],
    answers: [],
    matches: [],
    status: row.status as IdentifySession['status'],
    usage: null,
  };
}

export async function dbSaveUploadedFile(
  record: StoredFile,
  bytes: Buffer,
  clerkUserId: string | null
): Promise<StoredFile> {
  const db = requireDb();
  await db.insert(uploadedFiles).values({
    id: record.id,
    sessionId: record.sessionId,
    ownerKey: record.ownerKey,
    clerkUserId,
    originalName: record.originalName,
    mimeType: record.mimeType,
    kind: record.kind,
    sizeBytes: record.sizeBytes,
    sha256: record.sha256,
    storageKey: record.storagePath,
    contentBase64: bytes.toString('base64'),
    isPublic: false,
    createdAt: new Date(record.createdAt),
  });
  return record;
}

export async function dbGetStoredFile(id: string): Promise<StoredFile | undefined> {
  const db = requireDb();
  const rows = await db.select().from(uploadedFiles).where(eq(uploadedFiles.id, id)).limit(1);
  const row = rows[0];
  if (!row) return undefined;
  return {
    id: row.id,
    sessionId: row.sessionId || 'unassigned',
    ownerKey: row.ownerKey,
    clerkUserId: row.clerkUserId,
    originalName: row.originalName,
    mimeType: row.mimeType,
    kind: row.kind as StoredFile['kind'],
    sizeBytes: row.sizeBytes,
    sha256: row.sha256,
    storagePath: row.storageKey,
    createdAt: asIso(row.createdAt),
  };
}

export async function dbReadStoredFileBytes(file: StoredFile): Promise<Buffer> {
  const db = requireDb();
  const rows = await db.select().from(uploadedFiles).where(eq(uploadedFiles.id, file.id)).limit(1);
  const content = rows[0]?.contentBase64;
  if (!content) {
    throw new Error('Stored file content is missing.');
  }
  return Buffer.from(content, 'base64');
}

export async function dbSaveUsage(record: UsageRecord): Promise<void> {
  const db = requireDb();
  await db.insert(aiUsageEvents).values({
    id: record.id,
    sessionId: record.sessionId,
    ownerKey: record.ownerKey,
    mode: record.mode,
    provider: record.provider,
    requestCount: record.requestCount,
    estimatedCostUsd: record.estimatedCostUsd == null ? null : String(record.estimatedCostUsd),
    createdAt: new Date(record.createdAt),
  });
}

export async function dbSaveRfq(record: RfqRecord): Promise<RfqRecord> {
  const db = requireDb();
  await db.insert(rfqs).values({
    id: record.id,
    ownerKey: record.ownerKey,
    clerkUserId: record.clerkUserId || null,
    status: record.status,
    title: record.title,
    notes: record.notes,
    contactEmail: record.contactEmail,
    quantity: record.quantity,
    partId: record.partId,
    offeringId: record.offeringId,
    sessionId: record.sessionId,
    evidenceFileIds: record.evidenceFileIds,
    isDemo: record.isDemo,
    createdAt: new Date(record.createdAt),
  });
  return record;
}

export async function dbGetRfq(id: string): Promise<RfqRecord | undefined> {
  const db = requireDb();
  const rows = await db.select().from(rfqs).where(eq(rfqs.id, id)).limit(1);
  const row = rows[0];
  if (!row) return undefined;
  return {
    id: row.id,
    ownerKey: row.ownerKey,
    clerkUserId: row.clerkUserId,
    status: row.status,
    title: row.title || '',
    notes: row.notes || '',
    contactEmail: row.contactEmail || '',
    quantity: row.quantity,
    partId: row.partId,
    offeringId: row.offeringId,
    sessionId: row.sessionId,
    evidenceFileIds: (row.evidenceFileIds || []) as string[],
    isDemo: row.isDemo,
    createdAt: asIso(row.createdAt),
  };
}

export async function dbListRfqs(): Promise<RfqRecord[]> {
  const db = requireDb();
  const rows = await db.select().from(rfqs);
  return rows.map((row) => ({
    id: row.id,
    ownerKey: row.ownerKey,
    clerkUserId: row.clerkUserId,
    status: row.status,
    title: row.title || '',
    notes: row.notes || '',
    contactEmail: row.contactEmail || '',
    quantity: row.quantity,
    partId: row.partId,
    offeringId: row.offeringId,
    sessionId: row.sessionId,
    evidenceFileIds: (row.evidenceFileIds || []) as string[],
    isDemo: row.isDemo,
    createdAt: asIso(row.createdAt),
  }));
}

export async function dbSaveReferral(record: ReferralRecord): Promise<ReferralRecord> {
  const db = requireDb();
  await db.insert(referralEvents).values({
    id: record.id,
    ownerKey: record.ownerKey,
    clerkUserId: record.clerkUserId || null,
    offeringId: record.offeringId,
    supplierId: record.supplierId,
    destination: record.destination,
    createdAt: new Date(record.createdAt),
  });
  return record;
}

export async function dbSaveSupplierApplication(
  record: SupplierApplicationRecord
): Promise<SupplierApplicationRecord> {
  const db = requireDb();
  await db.insert(supplierApplications).values({
    id: record.id,
    ownerKey: record.ownerKey,
    clerkUserId: record.clerkUserId,
    companyName: record.companyName,
    contactEmail: record.contactEmail,
    notes: record.notes,
    status: record.status,
    createdAt: new Date(record.createdAt),
  });
  return record;
}

export async function dbUpsertAppUser(input: {
  clerkUserId: string;
  email: string | null;
  displayName?: string | null;
  role?: UserRole;
}): Promise<AppUserRecord> {
  const db = requireDb();
  const existing = await db
    .select()
    .from(appUsers)
    .where(eq(appUsers.clerkUserId, input.clerkUserId))
    .limit(1);
  const now = new Date();
  if (existing[0]) {
    await db
      .update(appUsers)
      .set({
        email: input.email,
        displayName: input.displayName ?? existing[0].displayName,
        updatedAt: now,
      })
      .where(eq(appUsers.clerkUserId, input.clerkUserId));
    return {
      id: existing[0].id,
      clerkUserId: existing[0].clerkUserId,
      email: input.email,
      displayName: input.displayName ?? existing[0].displayName,
      role: existing[0].role,
      companyName: existing[0].companyName,
      createdAt: asIso(existing[0].createdAt),
      updatedAt: now.toISOString(),
    };
  }
  const inserted = await db
    .insert(appUsers)
    .values({
      clerkUserId: input.clerkUserId,
      email: input.email,
      displayName: input.displayName || null,
      role: input.role || 'buyer',
    })
    .returning();
  const row = inserted[0];
  return {
    id: row.id,
    clerkUserId: row.clerkUserId,
    email: row.email,
    displayName: row.displayName,
    role: row.role,
    companyName: row.companyName,
    createdAt: asIso(row.createdAt),
    updatedAt: asIso(row.updatedAt),
  };
}

export async function dbGetAppUser(clerkUserId: string): Promise<AppUserRecord | undefined> {
  const db = requireDb();
  const rows = await db.select().from(appUsers).where(eq(appUsers.clerkUserId, clerkUserId)).limit(1);
  const row = rows[0];
  if (!row) return undefined;
  return {
    id: row.id,
    clerkUserId: row.clerkUserId,
    email: row.email,
    displayName: row.displayName,
    role: row.role,
    companyName: row.companyName,
    createdAt: asIso(row.createdAt),
    updatedAt: asIso(row.updatedAt),
  };
}

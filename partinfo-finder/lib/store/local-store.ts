import fs from 'fs';
import path from 'path';
import { createHash, randomUUID } from 'crypto';
import { privateStoreDir } from '../config';
import type {
  IdentifySession,
  ReferralRecord,
  RfqRecord,
  StoredFile,
  UsageRecord,
} from '../types';

interface StoreShape {
  files: StoredFile[];
  sessions: IdentifySession[];
  rfqs: RfqRecord[];
  referrals: ReferralRecord[];
  usage: UsageRecord[];
}

function rootDir(): string {
  return path.resolve(process.cwd(), privateStoreDir());
}

function storePath(): string {
  return path.join(rootDir(), 'store.json');
}

function uploadsDir(): string {
  return path.join(rootDir(), 'uploads');
}

function emptyStore(): StoreShape {
  return { files: [], sessions: [], rfqs: [], referrals: [], usage: [] };
}

function ensureStore(): void {
  fs.mkdirSync(uploadsDir(), { recursive: true });
  if (!fs.existsSync(storePath())) {
    fs.writeFileSync(storePath(), JSON.stringify(emptyStore(), null, 2));
  }
}

function readStore(): StoreShape {
  ensureStore();
  return JSON.parse(fs.readFileSync(storePath(), 'utf8')) as StoreShape;
}

function writeStore(store: StoreShape): void {
  ensureStore();
  fs.writeFileSync(storePath(), JSON.stringify(store, null, 2));
}

export function saveUploadedFile(input: {
  sessionId: string;
  ownerKey: string;
  clerkUserId?: string | null;
  originalName: string;
  mimeType: string;
  kind: StoredFile['kind'];
  bytes: Buffer;
}): StoredFile {
  const store = readStore();
  const id = randomUUID();
  const storagePath = path.join(uploadsDir(), id);
  fs.writeFileSync(storagePath, input.bytes);
  const record: StoredFile = {
    id,
    sessionId: input.sessionId,
    ownerKey: input.ownerKey,
    clerkUserId: input.clerkUserId || null,
    originalName: input.originalName,
    mimeType: input.mimeType,
    kind: input.kind,
    sizeBytes: input.bytes.length,
    sha256: createHash('sha256').update(input.bytes).digest('hex'),
    storagePath,
    createdAt: new Date().toISOString(),
  };
  store.files.push(record);
  writeStore(store);
  return record;
}

export function getStoredFile(id: string): StoredFile | undefined {
  return readStore().files.find((file) => file.id === id);
}

export function readStoredFileBytes(file: StoredFile): Buffer {
  return fs.readFileSync(file.storagePath);
}

export function canAccessFile(file: StoredFile, ownerKey: string): boolean {
  return file.ownerKey === ownerKey;
}

export function listSessionFiles(sessionId: string, ownerKey: string): StoredFile[] {
  return readStore().files.filter((file) => file.sessionId === sessionId && file.ownerKey === ownerKey);
}

export function saveSession(session: IdentifySession): IdentifySession {
  const store = readStore();
  const index = store.sessions.findIndex((item) => item.id === session.id);
  if (index >= 0) store.sessions[index] = session;
  else store.sessions.push(session);
  writeStore(store);
  return session;
}

export function getSession(id: string): IdentifySession | undefined {
  return readStore().sessions.find((session) => session.id === id);
}

export function saveUsage(record: UsageRecord): void {
  const store = readStore();
  store.usage.push(record);
  writeStore(store);
}

export function saveRfq(record: RfqRecord): RfqRecord {
  const store = readStore();
  store.rfqs.push(record);
  writeStore(store);
  return record;
}

export function getRfq(id: string): RfqRecord | undefined {
  return readStore().rfqs.find((rfq) => rfq.id === id);
}

export function listRfqs(ownerKey: string): RfqRecord[] {
  if (!ownerKey) return readStore().rfqs;
  return readStore().rfqs.filter((rfq) => rfq.ownerKey === ownerKey);
}

export function saveReferral(record: ReferralRecord): ReferralRecord {
  const store = readStore();
  store.referrals.push(record);
  writeStore(store);
  return record;
}

export function resetLocalStoreForTests(dir: string): void {
  process.env.PARTINTEL_PRIVATE_STORE_DIR = dir;
  fs.rmSync(path.resolve(process.cwd(), dir), { recursive: true, force: true });
}

import { clerkConfigured } from '../config';
import type { UserRole } from '../types';

export interface AccessSubject {
  ownerKey: string;
  clerkUserId?: string | null;
}

export function canAccessOwnedRecord(
  record: AccessSubject,
  ownerKey: string | null,
  clerkUserId: string | null
): boolean {
  if (clerkUserId && record.clerkUserId && record.clerkUserId === clerkUserId) {
    return true;
  }
  return Boolean(ownerKey && record.ownerKey === ownerKey);
}

export function canAccessStoredFile(
  file: AccessSubject,
  ownerKey: string | null,
  clerkUserId: string | null
): boolean {
  return canAccessOwnedRecord(file, ownerKey, clerkUserId);
}

export function adminUserIds(): string[] {
  return (process.env.PARTINTEL_ADMIN_USER_IDS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

export function isAdminUser(clerkUserId: string | null, role?: UserRole | null): boolean {
  if (!clerkUserId) return false;
  if (role === 'admin') return true;
  return adminUserIds().includes(clerkUserId);
}

export function canAccessAdmin(clerkUserId: string | null, role?: UserRole | null): boolean {
  if (!clerkConfigured()) return false;
  return isAdminUser(clerkUserId, role);
}

export function supplierRoleRestricted(role?: UserRole | null): boolean {
  return role === 'supplier';
}

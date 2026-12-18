import { cookies } from 'next/headers';
import { randomUUID } from 'crypto';

export const OWNER_COOKIE = 'partintel_sid';

export async function readOwnerKey(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(OWNER_COOKIE)?.value || null;
}

export function createOwnerKey(): string {
  return randomUUID();
}

import { readOwnerKey } from '../auth/owner';
import { readClerkUser } from '../auth/session';
import { clerkConfigured } from '../config';

export interface AccountIdentity {
  userId: string;
  email: string | null;
}

/** Without Clerk keys, local development gets one demo account per browser. Production never does. */
export function demoAccountsEnabled(): boolean {
  return !clerkConfigured() && process.env.NODE_ENV !== 'production';
}

export async function readAccount(): Promise<AccountIdentity | null> {
  // Reading the cookie first also stops Next.js from prebuilding personal pages.
  const ownerKey = await readOwnerKey();
  const clerk = await readClerkUser();
  if (clerk.userId) return { userId: clerk.userId, email: clerk.email };
  if (!demoAccountsEnabled()) return null;
  return ownerKey ? { userId: `demo:${ownerKey}`, email: null } : null;
}

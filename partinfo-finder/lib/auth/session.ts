import { clerkConfigured } from '../config';

export interface AuthContext {
  ownerKey: string | null;
  clerkUserId: string | null;
  email: string | null;
}

export async function readClerkUser(): Promise<{ userId: string | null; email: string | null }> {
  if (!clerkConfigured()) {
    return { userId: null, email: null };
  }
  const { auth, currentUser } = await import('@clerk/nextjs/server');
  const session = await auth();
  if (!session.isAuthenticated || !session.userId) {
    return { userId: null, email: null };
  }
  const user = await currentUser();
  return {
    userId: session.userId,
    email: user?.primaryEmailAddress?.emailAddress || user?.emailAddresses[0]?.emailAddress || null,
  };
}

import { NextResponse } from 'next/server';
import { readAccount } from '@/lib/account/identity';
import { accountStore } from '@/lib/account/store';
import { logServerError } from '@/lib/errors/user-facing';

export const runtime = 'nodejs';

export async function GET() {
  const account = await readAccount();
  if (!account) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });
  try {
    const store = accountStore();
    const [profile, savedParts, materialCosts, feedback, consentHistory] = await Promise.all([
      store.getProfile(account.userId),
      store.listSavedParts(account.userId),
      store.listCosts(account.userId),
      store.listFeedback(account.userId),
      store.listConsents(account.userId),
    ]);
    return new NextResponse(
      JSON.stringify({ email: account.email, profile, savedParts, materialCosts, feedback, consentHistory }, null, 2),
      {
        headers: {
          'Content-Type': 'application/json',
          'Content-Disposition': 'attachment; filename="partintel-account.json"',
          'Cache-Control': 'private, no-store',
        },
      }
    );
  } catch (error) {
    logServerError('account-export', error);
    return NextResponse.json({ error: "We couldn't prepare that file. Please try again." }, { status: 500 });
  }
}

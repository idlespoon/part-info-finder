import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { clerkConfigured } from '@/lib/config';
import { createOwnerKey, OWNER_COOKIE, readOwnerKey } from '@/lib/auth/owner';
import { readClerkUser } from '@/lib/auth/session';
import { saveSupplierApplication, upsertAppUser } from '@/lib/store/persist';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const clerk = await readClerkUser();
  if (clerkConfigured() && !clerk.userId) {
    return NextResponse.json({ error: 'Sign in to submit a supplier application.' }, { status: 401 });
  }

  const ownerKey = (await readOwnerKey()) || createOwnerKey();
  const body = (await request.json()) as {
    companyName?: string;
    contactEmail?: string;
    notes?: string;
  };

  if (!body.companyName?.trim() || !body.contactEmail?.trim()) {
    return NextResponse.json({ error: 'Company name and contact email are required.' }, { status: 400 });
  }

  if (clerk.userId) {
    await upsertAppUser({
      clerkUserId: clerk.userId,
      email: clerk.email,
      role: 'supplier',
    });
  }

  const application = await saveSupplierApplication({
    id: randomUUID(),
    ownerKey,
    clerkUserId: clerk.userId,
    companyName: body.companyName.trim(),
    contactEmail: body.contactEmail.trim(),
    notes: body.notes?.trim() || '',
    status: 'submitted',
    createdAt: new Date().toISOString(),
  });

  const response = NextResponse.json({
    application,
    notice: 'Application recorded for review. This does not create a live marketplace listing.',
  });
  response.cookies.set(OWNER_COOKIE, ownerKey, { httpOnly: true, sameSite: 'lax', path: '/' });
  return response;
}

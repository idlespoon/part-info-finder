import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { clerkConfigured } from '@/lib/config';
import { canAccessOwnedRecord, canAccessStoredFile, supplierRoleRestricted } from '@/lib/auth/access';
import { createOwnerKey, OWNER_COOKIE, readOwnerKey } from '@/lib/auth/owner';
import { readClerkUser } from '@/lib/auth/session';
import { getOffering, getPart } from '@/lib/catalog/repository';
import { checkRfqLimit } from '@/lib/cost/limits';
import { getAppUser, getSession, getStoredFile, saveRfq, upsertAppUser } from '@/lib/store/persist';
import { logServerError, USER_ERRORS } from '@/lib/errors/user-facing';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const clerk = await readClerkUser();
  if (clerkConfigured() && !clerk.userId) {
    return NextResponse.json({ error: USER_ERRORS.authRequired }, { status: 401 });
  }

  const ownerKey = (await readOwnerKey()) || createOwnerKey();
  const limit = checkRfqLimit(clerk.userId || ownerKey);
  if (!limit.ok) {
    return NextResponse.json({ error: USER_ERRORS.rfqLimit }, { status: 429 });
  }

  if (clerk.userId) {
    const existing = await getAppUser(clerk.userId);
    if (supplierRoleRestricted(existing?.role)) {
      return NextResponse.json({ error: USER_ERRORS.supplierRfqDenied }, { status: 403 });
    }
    await upsertAppUser({ clerkUserId: clerk.userId, email: clerk.email });
  }

  const body = (await request.json()) as {
    title?: string;
    notes?: string;
    contactEmail?: string;
    quantity?: number;
    partId?: string;
    offeringId?: string;
    sessionId?: string;
    evidenceFileIds?: string[];
  };

  if (!body.contactEmail?.trim()) {
    return NextResponse.json({ error: USER_ERRORS.rfqEmailRequired }, { status: 400 });
  }

  const quantity = Number(body.quantity || 1);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return NextResponse.json({ error: USER_ERRORS.rfqQuantityInvalid }, { status: 400 });
  }

  if (body.partId && !getPart(body.partId)) {
    return NextResponse.json({ error: 'Unknown part.' }, { status: 400 });
  }
  if (body.offeringId && !getOffering(body.offeringId)) {
    return NextResponse.json({ error: 'Unknown offering.' }, { status: 400 });
  }
  if (body.sessionId) {
    const identify = await getSession(body.sessionId);
    if (!identify || !canAccessOwnedRecord(identify, ownerKey, clerk.userId)) {
      return NextResponse.json({ error: USER_ERRORS.sessionNotFound }, { status: 404 });
    }
  }

  const evidenceFileIds = [];
  for (const id of body.evidenceFileIds || []) {
    const file = await getStoredFile(id);
    if (file && canAccessStoredFile(file, ownerKey, clerk.userId)) evidenceFileIds.push(id);
  }

  try {
    const rfq = await saveRfq({
      id: randomUUID(),
      ownerKey,
      clerkUserId: clerk.userId,
      status: 'submitted',
      title: body.title?.trim() || 'Part identification RFQ',
      notes: body.notes?.trim() || '',
      contactEmail: body.contactEmail.trim(),
      quantity,
      partId: body.partId || null,
      offeringId: body.offeringId || null,
      sessionId: body.sessionId || null,
      evidenceFileIds,
      isDemo: true,
      createdAt: new Date().toISOString(),
    });

    const response = NextResponse.json({ rfq });
    response.cookies.set(OWNER_COOKIE, ownerKey, { httpOnly: true, sameSite: 'lax', path: '/' });
    return response;
  } catch (error) {
    logServerError('rfq-submit', error);
    return NextResponse.json({ error: USER_ERRORS.rfqSubmitFailed }, { status: 500 });
  }
}

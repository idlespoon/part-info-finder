import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { clerkConfigured } from '@/lib/config';
import { createOwnerKey, OWNER_COOKIE, readOwnerKey } from '@/lib/auth/owner';
import { getOffering, getPart } from '@/lib/catalog/repository';
import { getSession, getStoredFile, saveRfq } from '@/lib/store/local-store';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (clerkConfigured()) {
    const { auth } = await import('@clerk/nextjs/server');
    const session = await auth();
    if (!session.userId) {
      return NextResponse.json({ error: 'Sign in to submit an RFQ.' }, { status: 401 });
    }
  }

  const ownerKey = (await readOwnerKey()) || createOwnerKey();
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
    return NextResponse.json({ error: 'Contact email is required.' }, { status: 400 });
  }

  const quantity = Number(body.quantity || 1);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return NextResponse.json({ error: 'Quantity must be greater than zero.' }, { status: 400 });
  }

  if (body.partId && !getPart(body.partId)) {
    return NextResponse.json({ error: 'Unknown part.' }, { status: 400 });
  }
  if (body.offeringId && !getOffering(body.offeringId)) {
    return NextResponse.json({ error: 'Unknown offering.' }, { status: 400 });
  }
  if (body.sessionId) {
    const identify = getSession(body.sessionId);
    if (!identify || identify.ownerKey !== ownerKey) {
      return NextResponse.json({ error: 'Identification session not found.' }, { status: 404 });
    }
  }

  const evidenceFileIds = (body.evidenceFileIds || []).filter((id) => {
    const file = getStoredFile(id);
    return Boolean(file && file.ownerKey === ownerKey);
  });

  const rfq = saveRfq({
    id: randomUUID(),
    ownerKey,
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
}

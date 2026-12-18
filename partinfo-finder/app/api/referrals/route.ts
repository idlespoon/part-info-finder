import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { createOwnerKey, OWNER_COOKIE, readOwnerKey } from '@/lib/auth/owner';
import { readClerkUser } from '@/lib/auth/session';
import { getOffering, getSupplier } from '@/lib/catalog/repository';
import { saveReferral } from '@/lib/store/persist';
import { logServerError, USER_ERRORS } from '@/lib/errors/user-facing';

export async function POST(request: Request) {
  const ownerKey = (await readOwnerKey()) || createOwnerKey();
  const clerk = await readClerkUser();
  const body = (await request.json()) as { offeringId?: string };
  if (!body.offeringId) {
    return NextResponse.json({ error: 'Offering is required.' }, { status: 400 });
  }
  const offering = getOffering(body.offeringId);
  if (!offering) {
    return NextResponse.json({ error: 'Unknown offering.' }, { status: 404 });
  }
  const supplier = getSupplier(offering.supplierId);
  try {
    const referral = await saveReferral({
      id: randomUUID(),
      ownerKey,
      clerkUserId: clerk.userId,
      offeringId: offering.id,
      supplierId: offering.supplierId,
      destination: supplier?.website || null,
      createdAt: new Date().toISOString(),
    });
    const response = NextResponse.json({
      referral,
      destination: supplier?.website || null,
      notice: supplier?.website
        ? 'Referral recorded. Demo destinations are placeholders, not live supplier sites.'
        : 'Referral recorded. No public supplier website is documented.',
    });
    response.cookies.set(OWNER_COOKIE, ownerKey, { httpOnly: true, sameSite: 'lax', path: '/' });
    return response;
  } catch (error) {
    logServerError('referrals', error);
    return NextResponse.json({ error: USER_ERRORS.referralFailed }, { status: 500 });
  }
}

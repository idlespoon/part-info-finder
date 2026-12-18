import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { createOwnerKey, OWNER_COOKIE, readOwnerKey } from '@/lib/auth/owner';
import { getOffering, getSupplier } from '@/lib/catalog/repository';
import { saveReferral } from '@/lib/store/local-store';

export async function POST(request: Request) {
  const ownerKey = (await readOwnerKey()) || createOwnerKey();
  const body = (await request.json()) as { offeringId?: string };
  if (!body.offeringId) {
    return NextResponse.json({ error: 'Offering is required.' }, { status: 400 });
  }
  const offering = getOffering(body.offeringId);
  if (!offering) {
    return NextResponse.json({ error: 'Unknown offering.' }, { status: 404 });
  }
  const supplier = getSupplier(offering.supplierId);
  const referral = saveReferral({
    id: randomUUID(),
    ownerKey,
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
}

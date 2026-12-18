import { NextResponse } from 'next/server';
import { canAccessOwnedRecord } from '@/lib/auth/access';
import { readOwnerKey } from '@/lib/auth/owner';
import { readClerkUser } from '@/lib/auth/session';
import { getRfq } from '@/lib/store/persist';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ownerKey = await readOwnerKey();
  const clerk = await readClerkUser();
  const { id } = await context.params;
  const rfq = await getRfq(id);
  if (!rfq || !canAccessOwnedRecord(rfq, ownerKey, clerk.userId)) {
    return NextResponse.json({ error: 'RFQ not found.' }, { status: 404 });
  }
  return NextResponse.json({ rfq });
}

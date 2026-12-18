import { NextResponse } from 'next/server';
import { canAccessOwnedRecord } from '@/lib/auth/access';
import { readOwnerKey } from '@/lib/auth/owner';
import { readClerkUser } from '@/lib/auth/session';
import { getRfq } from '@/lib/store/persist';
import { USER_ERRORS } from '@/lib/errors/user-facing';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ownerKey = await readOwnerKey();
  const clerk = await readClerkUser();
  const { id } = await context.params;
  const rfq = await getRfq(id);
  if (!rfq || !canAccessOwnedRecord(rfq, ownerKey, clerk.userId)) {
    return NextResponse.json({ error: USER_ERRORS.rfqNotFound }, { status: 404 });
  }
  return NextResponse.json({ rfq });
}

import { NextResponse } from 'next/server';
import { readOwnerKey } from '@/lib/auth/owner';
import { getRfq } from '@/lib/store/local-store';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ownerKey = await readOwnerKey();
  const { id } = await context.params;
  const rfq = getRfq(id);
  if (!rfq || !ownerKey || rfq.ownerKey !== ownerKey) {
    return NextResponse.json({ error: 'RFQ not found.' }, { status: 404 });
  }
  return NextResponse.json({ rfq });
}

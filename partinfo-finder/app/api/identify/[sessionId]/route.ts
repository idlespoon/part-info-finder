import { NextResponse } from 'next/server';
import { readOwnerKey } from '@/lib/auth/owner';
import { getSession } from '@/lib/store/local-store';
import { getSupplier, listOfferingsForPart } from '@/lib/catalog/repository';
import { scoreOffering } from '@/lib/compare/score';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const ownerKey = await readOwnerKey();
  const { sessionId } = await context.params;
  const session = getSession(sessionId);
  if (!session || !ownerKey || session.ownerKey !== ownerKey) {
    return NextResponse.json({ error: 'Identification session not found.' }, { status: 404 });
  }

  const sourcing = session.matches.map((match) => {
    const offers = listOfferingsForPart(match.part.id).map((offering) => {
      const supplier = getSupplier(offering.supplierId);
      return {
        offering,
        supplier,
        score: scoreOffering(match.part, offering),
        missingPrice: offering.priceCents == null,
        missingDelivery: offering.leadTimeDays == null,
      };
    });
    return { match, offers };
  });

  return NextResponse.json({
    session,
    sourcing,
    labels: {
      demoCatalog: true,
      paidAi: session.interpretation?.mode === 'paid',
    },
  });
}

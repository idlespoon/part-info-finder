import { NextResponse } from 'next/server';
import { canAccessOwnedRecord } from '@/lib/auth/access';
import { readOwnerKey } from '@/lib/auth/owner';
import { readClerkUser } from '@/lib/auth/session';
import { getSession } from '@/lib/store/persist';
import { USER_ERRORS } from '@/lib/errors/user-facing';
import { toApprovedProductRecord, offerVerificationLabel, toCatalogOfferContract } from '@/lib/catalog/contract';
import { getSupplier, listOfferingsForPart } from '@/lib/catalog/repository';
import { scoreOffering } from '@/lib/compare/score';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const ownerKey = await readOwnerKey();
  const clerk = await readClerkUser();
  const { sessionId } = await context.params;
  const session = await getSession(sessionId);
  if (!session || !canAccessOwnedRecord(session, ownerKey, clerk.userId)) {
    return NextResponse.json({ error: USER_ERRORS.sessionNotFound }, { status: 404 });
  }

  const sourcing = session.matches.map((match) => {
    const offers = listOfferingsForPart(match.part.id).map((offering) => {
      const supplier = getSupplier(offering.supplierId);
      const contractOffer = toCatalogOfferContract(offering);
      return {
        offering,
        supplier,
        score: scoreOffering(match.part, offering),
        missingPrice: offering.priceCents == null,
        missingDelivery: offering.leadTimeDays == null,
        verificationLabel: offerVerificationLabel(contractOffer),
        confirmedLiveOffer: false,
      };
    });
    return {
      match,
      offers,
      catalogRecord: toApprovedProductRecord(match.part),
    };
  });

  return NextResponse.json({
    session,
    sourcing,
    labels: {
      demoCatalog: true,
      paidAi: session.interpretation?.mode === 'paid',
      catalogContractVersion: '0.3.1',
    },
  });
}

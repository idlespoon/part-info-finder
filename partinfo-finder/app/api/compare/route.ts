import { NextResponse } from 'next/server';
import { getOffering, getPart, getSupplier } from '@/lib/catalog/repository';
import { scoreOffering } from '@/lib/compare/score';

export async function POST(request: Request) {
  const body = (await request.json()) as { offeringIds?: string[] };
  const ids = body.offeringIds || [];
  if (ids.length < 2) {
    return NextResponse.json({ error: 'Select at least two offerings to compare.' }, { status: 400 });
  }

  const rows = ids.map((id) => {
    const offering = getOffering(id);
    if (!offering) return null;
    const part = getPart(offering.partId);
    const supplier = getSupplier(offering.supplierId);
    if (!part || !supplier) return null;
    return {
      offering,
      part,
      supplier,
      score: scoreOffering(part, offering),
    };
  });

  if (rows.some((row) => !row)) {
    return NextResponse.json({ error: 'One or more offerings were not found.' }, { status: 404 });
  }

  return NextResponse.json({ demoCatalog: true, rows });
}

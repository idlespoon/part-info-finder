import { getPart, getSupplier, listOfferingsForPart } from '@/lib/catalog/repository';
import { scoreOffering } from '@/lib/compare/score';

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ partId?: string }>;
}) {
  const params = await searchParams;
  const selectedPart = (params.partId && getPart(params.partId)) || getPart('part-6205-2rs');
  const rows = (selectedPart ? listOfferingsForPart(selectedPart.id) : []).map((offering) => {
    const part = getPart(offering.partId)!;
    const supplier = getSupplier(offering.supplierId)!;
    return { offering, part, supplier, score: scoreOffering(part, offering) };
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold text-navy-800">Supplier comparison</h1>
      <p className="text-slate-600">
        Deterministic scores use documented fields only. Unknown price or delivery stays unknown.
      </p>
      {selectedPart && (
        <p className="text-sm text-slate-600">
          Comparing offers for {selectedPart.manufacturer} {selectedPart.partNumber}
          {selectedPart.isDemo ? ' · Demo catalog' : ''}.
        </p>
      )}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-100">
            <tr>
              <th className="p-3">Supplier</th>
              <th className="p-3">Price</th>
              <th className="p-3">Delivery</th>
              <th className="p-3">Score</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.offering.id} className="border-t">
                <td className="p-3">{row.supplier.name}</td>
                <td className="p-3">
                  {row.offering.priceCents == null
                    ? 'unknown'
                    : `$${(row.offering.priceCents / 100).toFixed(2)}`}
                </td>
                <td className="p-3">
                  {row.offering.leadTimeDays == null ? 'unknown' : `${row.offering.leadTimeDays} days`}
                </td>
                <td className="p-3">{row.score.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && (
        <p className="text-sm text-slate-600">No documented supplier offers are available for this part.</p>
      )}
      <p className="text-sm text-slate-600">
        Verified data outranks unverified data. Demo listings are not confirmed commercial offers.
      </p>
    </div>
  );
}

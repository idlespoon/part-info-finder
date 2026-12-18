import { getPart, getSupplier, listOfferingsForPart } from '@/lib/catalog/repository';
import { compareBuyerRows, presentBuyerComparison } from '@/lib/compare/presentation';

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ partId?: string }>;
}) {
  const params = await searchParams;
  const selectedPart = (params.partId && getPart(params.partId)) || getPart('part-6205-2rs');
  const rows = (selectedPart ? listOfferingsForPart(selectedPart.id) : [])
    .map((offering) =>
      presentBuyerComparison(
        selectedPart!,
        offering,
        getSupplier(offering.supplierId) || null,
        false,
        'Catalog comparison. Identification compatibility is evaluated separately.'
      )
    )
    .sort(compareBuyerRows);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold text-navy-800">Supplier comparison</h1>
      <p className="text-slate-600">
        Compare purchasing details first. Unknown prices or shipping costs stay unknown and are never
        treated as zero.
      </p>
      {selectedPart && (
        <p className="text-sm text-slate-600">
          Comparing offers for {selectedPart.manufacturer} {selectedPart.partNumber}
          {selectedPart.isDemo ? ' · Demo catalog, not live inventory' : ''}.
        </p>
      )}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-100">
            <tr>
              <th className="p-3">Supplier</th>
              <th className="p-3">Compatibility</th>
              <th className="p-3">Availability</th>
              <th className="p-3">Total acquisition cost</th>
              <th className="p-3">Delivery</th>
              <th className="p-3">Freshness</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.offeringId} className="border-t align-top">
                <td className="p-3">
                  {row.supplierName}
                  {row.demo ? ' · Demo' : ''}
                </td>
                <td className="p-3">{row.compatibility}</td>
                <td className="p-3">{row.availability}</td>
                <td className="p-3">
                  <p>{row.totalAcquisitionCost}</p>
                  <p className="text-slate-500">Item price: {row.itemPrice}</p>
                  <p className="text-slate-500">{row.shipping}</p>
                </td>
                <td className="p-3">{row.delivery}</td>
                <td className="p-3">{row.freshness}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.map((row) => (
        <details key={`${row.offeringId}-score`} className="rounded-md border border-slate-200 bg-white p-3 text-sm">
          <summary className="cursor-pointer font-medium">How scoring works for {row.supplierName}</summary>
          <p className="mt-2">Internal score: {row.score.score}</p>
          <ul className="mt-2 list-disc pl-5">
            {row.score.breakdown.map((item) => (
              <li key={item.factor}>
                {item.note} ({item.value})
              </li>
            ))}
          </ul>
          {row.score.disclaimers.map((item) => (
            <p key={item} className="mt-2 text-amber-950">
              {item}
            </p>
          ))}
        </details>
      ))}
      {rows.length === 0 && (
        <p className="text-sm text-slate-600">No documented supplier offers are available for this part.</p>
      )}
    </div>
  );
}

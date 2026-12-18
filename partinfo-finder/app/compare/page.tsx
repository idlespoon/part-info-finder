import { DEMO_OFFERINGS } from '@/lib/catalog/demo-catalog';
import { getPart, getSupplier } from '@/lib/catalog/repository';
import { scoreOffering } from '@/lib/compare/score';

export default function ComparePage() {
  const rows = DEMO_OFFERINGS.filter((offering) => offering.partId === 'part-6205-2rs').map((offering) => {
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
      <p className="text-sm text-slate-600">
        Demo comparison for SKF 6205-2RS. Verified data outranks unverified data. Demo listings are
        not confirmed commercial offers.
      </p>
    </div>
  );
}

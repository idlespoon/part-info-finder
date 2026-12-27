import { PartCommunity } from '@/components/account/PartCommunity';
import { notFound } from 'next/navigation';
import { getPart, getSupplier, listOfferingsForPart } from '@/lib/catalog/repository';
import { presentBuyerComparison } from '@/lib/compare/presentation';
import { formatSpecification } from '@/lib/format/labels';
import { toApprovedProductRecord } from '@/lib/catalog/contract';

export default async function PartPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const part = getPart(id);
  if (!part) notFound();
  const offers = listOfferingsForPart(part.id);
  const record = toApprovedProductRecord(part);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm uppercase tracking-wide text-teal-700">
          {part.isDemo ? 'Demo catalog record' : 'Catalog record'}
        </p>
        <h1 className="text-3xl font-semibold text-navy-800">{part.title}</h1>
        <p className="mt-2 text-slate-600">
          {part.manufacturer} {part.partNumber}
        </p>
      </div>
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Documented specifications</h2>
        <p className="mt-1 text-sm text-slate-600">
          Values are shown as stored. Missing specifications are not invented.
        </p>
        <dl className="mt-3 grid gap-3 md:grid-cols-2">
          {Object.entries(part.specs).map(([key, value]) => {
            const formatted = formatSpecification(key, value);
            return (
              <div key={key}>
                <dt className="text-sm text-slate-500">{formatted.label}</dt>
                <dd>{formatted.display}</dd>
              </div>
            );
          })}
        </dl>
        {part.safetyCritical && (
          <p className="mt-4 text-sm text-amber-900">
            Safety-critical component. Qualified review is required before replacement.
          </p>
        )}
        <details className="mt-4 rounded-md bg-slate-50 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Source provenance</summary>
          <p className="mt-2">Verification: {record.verificationStatus}</p>
          <p>Freshness: {record.dataFreshness.status}</p>
          <p>{record.sourceReferences[0]?.citation}</p>
        </details>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Supplier offers</h2>
        {offers.map((offer) => {
          const row = presentBuyerComparison(part, offer, getSupplier(offer.supplierId) || null, false);
          return (
            <article key={offer.id} className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="font-medium">{row.supplierName}</h3>
              <p>Availability: {row.availability}</p>
              <p>Item price: {row.itemPrice}</p>
              <p>Total acquisition cost: {row.totalAcquisitionCost}</p>
              <p>Delivery: {row.delivery}</p>
              {row.demo && <p className="text-sm text-amber-950">Demo listing. Not live inventory.</p>}
            </article>
          );
        })}
      </section>
      <PartCommunity part={part} />
    </div>
  );
}

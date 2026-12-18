import { notFound } from 'next/navigation';
import { getPart, getSupplier, listOfferingsForPart } from '@/lib/catalog/repository';
import { scoreOffering } from '@/lib/compare/score';

export default async function PartPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const part = getPart(id);
  if (!part) notFound();
  const offers = listOfferingsForPart(part.id);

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
        <dl className="mt-3 grid gap-2 md:grid-cols-2">
          {Object.entries(part.specs).map(([key, value]) => (
            <div key={key}>
              <dt className="text-sm text-slate-500">{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {part.safetyCritical && (
          <p className="mt-4 text-sm text-amber-900">
            Safety-critical component. Qualified review is required before replacement.
          </p>
        )}
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Supplier offers</h2>
        {offers.map((offer) => {
          const supplier = getSupplier(offer.supplierId);
          const score = scoreOffering(part, offer);
          return (
            <article key={offer.id} className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="font-medium">{supplier?.name}</h3>
              <p>Price: {offer.priceCents == null ? 'unknown' : `$${(offer.priceCents / 100).toFixed(2)}`}</p>
              <p>Delivery: {offer.leadTimeDays == null ? 'unknown' : `${offer.leadTimeDays} days`}</p>
              <p className="text-sm text-slate-600">Compare score: {score.score}</p>
              {score.disclaimers.map((item) => (
                <p key={item} className="text-sm text-amber-900">
                  {item}
                </p>
              ))}
            </article>
          );
        })}
      </section>
    </div>
  );
}

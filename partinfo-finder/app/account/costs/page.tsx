import Link from 'next/link';
import { addCost, deleteCost } from '../actions';
import { ActionForm } from '@/components/account/ActionForm';
import { Card, Checkbox, Field, inputClass } from '@/components/account/fields';
import { readAccount } from '@/lib/account/identity';
import { formatPrice, MIN_AGE_MONTHS, MIN_CONTRIBUTORS, UNITS } from '@/lib/account/prices';
import { hasCostConsent } from '@/lib/account/service';
import { accountStore } from '@/lib/account/store';
import { getPart } from '@/lib/catalog/repository';

export default async function CostsPage({
  searchParams,
}: {
  searchParams: Promise<{ part?: string | string[] }>;
}) {
  const account = await readAccount();
  if (!account) return null;
  const { part: partId } = await searchParams;
  const part = typeof partId === 'string' ? getPart(partId) : undefined;
  const [costs, consented] = await Promise.all([
    accountStore().listCosts(account.userId),
    hasCostConsent(account.userId),
  ]);

  return (
    <>
      <Card title="Add a material cost">
        <p className="text-sm text-slate-600">
          Keep a record of what you paid. Costs stay private unless you choose to share them.
        </p>
        <ActionForm key={part?.id} action={addCost} submitLabel="Save cost" resetOnSuccess>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Material or part" name="item" required maxLength={160} defaultValue={part?.title} placeholder="1/2 in. drywall, 4x8" />
            <Field label="Date bought" name="purchasedOn" type="date" required />
            <Field label="Price per unit (US dollars, before tax)" name="unitPrice" inputMode="decimal" required placeholder="14.25" />
            <label className="block text-sm font-medium">
              Unit
              <select name="unit" className={inputClass} defaultValue="each">
                {UNITS.map((unit) => (
                  <option key={unit}>{unit}</option>
                ))}
              </select>
            </label>
            <Field label="Quantity" name="quantity" inputMode="decimal" required defaultValue="1" />
            <Field label="City or region (optional)" name="region" maxLength={80} />
            <Field label="Manufacturer (optional)" name="manufacturer" maxLength={80} defaultValue={part?.manufacturer} />
            <Field label="Part number (optional)" name="partNumber" maxLength={80} defaultValue={part?.partNumber} />
            <Field label="Supplier (optional, never shown to members)" name="supplier" maxLength={120} />
          </div>
          {consented ? (
            <Checkbox name="shared">
              Share this price. It needs a manufacturer and part number to count toward a typical price,
              and is used only once it is {MIN_AGE_MONTHS} months old and at least {MIN_CONTRIBUTORS} members
              have shared one.
            </Checkbox>
          ) : (
            <p className="text-sm">
              This will be private. To share prices, turn on cost sharing in{' '}
              <Link href="/account/privacy">Privacy and data</Link>.
            </p>
          )}
        </ActionForm>
      </Card>
      <Card title="Your costs">
        {costs.length === 0 && <p className="text-sm text-slate-600">None yet.</p>}
        <ul className="space-y-4 text-sm">
          {costs.map((cost) => (
            <li key={cost.id}>
              <p className="font-medium">{cost.item}</p>
              <p className="text-slate-600">
                {formatPrice(cost.unitPrice)} per {cost.unit} · quantity {cost.quantity} · {cost.purchasedOn}
                {cost.supplier && ` · ${cost.supplier}`} · {cost.shared ? 'Shared' : 'Private'}
              </p>
              <ActionForm action={deleteCost} submitLabel="Delete" look="quiet" className="">
                <input type="hidden" name="id" value={cost.id} />
              </ActionForm>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

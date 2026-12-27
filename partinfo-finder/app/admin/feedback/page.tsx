import { reviewFeedback } from '@/app/account/actions';
import { ActionForm } from '@/components/account/ActionForm';
import { Card, Checkbox, inputClass } from '@/components/account/fields';
import { formatPrice } from '@/lib/account/prices';
import { accountStore } from '@/lib/account/store';
import { FEEDBACK_STATUSES } from '@/lib/account/types';
import { canAccessAdmin } from '@/lib/auth/access';
import { readClerkUser } from '@/lib/auth/session';
import { getPart } from '@/lib/catalog/repository';
import { getAppUser } from '@/lib/store/persist';

export const dynamic = 'force-dynamic';

export default async function AdminFeedbackPage() {
  const clerk = await readClerkUser();
  const user = clerk.userId ? await getAppUser(clerk.userId) : undefined;
  if (!canAccessAdmin(clerk.userId, user?.role)) return <p>Administrator access required.</p>;

  const store = accountStore();
  const [items, costs] = await Promise.all([store.allFeedback(), store.allSharedCosts()]);
  const contactIds = [...new Set(items.flatMap((item) => (item.mayContact && item.userId ? [item.userId] : [])))];
  const emails = new Map(
    await Promise.all(contactIds.map(async (id) => [id, (await getAppUser(id))?.email] as const))
  );
  const rated = items.filter((item) => item.kind === 'part_match');
  const right = rated.filter((item) => item.verdict === 'right').length;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold text-navy-800">Feedback and shared costs</h1>
      <p>
        {rated.length === 0
          ? 'No part matches rated yet.'
          : `${right} of ${rated.length} rated part matches were right.`}
      </p>
      <Card title={`Feedback (${items.length})`}>
        <ul className="space-y-6">
          {items.map((item) => (
            <li key={item.id} className="space-y-3 border-t border-slate-200 pt-4 text-sm">
              <p className="text-slate-600">
                {item.createdAt.slice(0, 10)} · {item.kind.replaceAll('_', ' ')}
                {item.verdict && `: ${item.verdict}`}
                {item.partId && ` · ${getPart(item.partId)?.title || item.partId}`}
                {item.mayContact && item.userId && ` · May email ${emails.get(item.userId) || '(no address on file)'}`}
              </p>
              <p className="whitespace-pre-wrap break-words">{item.comment || 'No comment.'}</p>
              <ActionForm action={reviewFeedback} submitLabel="Save review" className="space-y-3">
                <input type="hidden" name="id" value={item.id} />
                <label className="block font-medium">
                  Status
                  <select name="status" defaultValue={item.status} className={inputClass}>
                    {FEEDBACK_STATUSES.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </label>
                <label className="block font-medium">
                  Reply (the author sees it, and so does everyone if published)
                  <textarea name="reply" rows={2} maxLength={2000} defaultValue={item.reply || ''} className={inputClass} />
                </label>
                {item.mayPublish ? (
                  <Checkbox name="published" defaultChecked={item.published}>
                    Show on the site
                  </Checkbox>
                ) : (
                  <p className="text-slate-600">The author did not agree to show this on the site.</p>
                )}
              </ActionForm>
            </li>
          ))}
        </ul>
      </Card>
      <Card title={`Shared costs (${costs.length})`}>
        <ul className="space-y-2 text-sm">
          {costs.map((cost) => (
            <li key={cost.id}>
              {cost.item} · {[cost.manufacturer, cost.partNumber].filter(Boolean).join(' ') || 'No part number'} ·{' '}
              {formatPrice(cost.unitPrice)} per {cost.unit} · {cost.purchasedOn}
              {cost.region && ` · ${cost.region}`}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

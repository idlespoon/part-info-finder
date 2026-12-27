import Link from 'next/link';
import { toggleSavedPart } from '@/app/account/actions';
import { readAccount } from '@/lib/account/identity';
import { formatPrice } from '@/lib/account/prices';
import { publicFeedback, typicalPrice } from '@/lib/account/service';
import { accountStore } from '@/lib/account/store';
import { signInRedirectUrl } from '@/lib/auth/redirect';
import { logServerError } from '@/lib/errors/user-facing';
import type { CatalogPart } from '@/lib/types';
import { ActionForm } from './ActionForm';
import { FeedbackForm } from './FeedbackForm';
import { FeedbackList } from './FeedbackList';

async function load(part: CatalogPart) {
  try {
    const account = await readAccount();
    const [feedback, saved, price] = await Promise.all([
      publicFeedback(part.id),
      account ? accountStore().listSavedParts(account.userId) : [],
      account ? typicalPrice(part) : null,
    ]);
    return { account, feedback, isSaved: saved.some((row) => row.partId === part.id), price };
  } catch (error) {
    // The part page must keep working even if the account tables are unavailable.
    logServerError('part-community', error);
    return null;
  }
}

export async function PartCommunity({ part }: { part: CatalogPart }) {
  const data = await load(part);
  if (!data) return null;
  const { account, feedback, isSaved, price } = data;

  return (
    <>
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-xl font-semibold">What members pay</h2>
        {!account ? (
          <p className="text-sm">
            <Link href={signInRedirectUrl(`/parts/${part.id}`)}>Sign in</Link> to save this part and see
            typical prices shared by members.
          </p>
        ) : (
          <>
            {price ? (
              <p>
                About <strong>{formatPrice(price.typicalPrice)}</strong> per {price.unit}, from{' '}
                {price.contributors} members. Past purchases, not a quote.
              </p>
            ) : (
              <p className="text-sm text-slate-600">
                Not enough members have shared a price yet.{' '}
                <Link href={`/account/costs?part=${part.id}`}>Add what you paid</Link>.
              </p>
            )}
            <ActionForm
              action={toggleSavedPart}
              submitLabel={isSaved ? 'Remove from saved parts' : 'Save this part'}
              look="quiet"
              className="space-y-1"
            >
              <input type="hidden" name="partId" value={part.id} />
              <input type="hidden" name="saved" value={isSaved ? 'yes' : 'no'} />
            </ActionForm>
          </>
        )}
      </section>
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-xl font-semibold">Feedback on this part</h2>
        {feedback.length > 0 && <FeedbackList items={feedback} />}
        <FeedbackForm partId={part.id} signedIn={Boolean(account)} />
      </section>
    </>
  );
}

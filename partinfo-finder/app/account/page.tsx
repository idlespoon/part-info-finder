import Link from 'next/link';
import { deleteFeedback, toggleSavedPart, updateProfile } from './actions';
import { ActionForm } from '@/components/account/ActionForm';
import { Card } from '@/components/account/fields';
import { ProfileFields } from '@/components/account/ProfileFields';
import { readAccount } from '@/lib/account/identity';
import { accountStore } from '@/lib/account/store';
import { getPart } from '@/lib/catalog/repository';

const STATUS = { new: 'Received', reviewing: 'Being looked at', done: 'Done', declined: 'Not planned' };

export default async function AccountPage() {
  const account = await readAccount();
  if (!account) return null;
  const store = accountStore();
  const [profile, saved, feedback, activity] = await Promise.all([
    store.getProfile(account.userId),
    store.listSavedParts(account.userId),
    store.listFeedback(account.userId),
    store.listActivity(account.userId),
  ]);

  return (
    <>
      {!profile && (
        <p className="rounded-md bg-teal-50 p-3 text-sm">
          <Link href="/welcome">Finish setting up your account</Link> to choose what you share.
        </p>
      )}
      <Card title="Profile">
        <ActionForm action={updateProfile} submitLabel="Save profile">
          <ProfileFields profile={profile} />
        </ActionForm>
      </Card>
      <Card title="Saved parts">
        {saved.length === 0 && (
          <p className="text-sm text-slate-600">
            Nothing saved yet. Open a part from the <Link href="/search">catalog</Link> and choose Save this part.
          </p>
        )}
        <ul className="space-y-3">
          {saved.map((row) => (
            <li key={row.id} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <Link href={`/parts/${row.partId}`}>{getPart(row.partId)?.title || 'Part no longer listed'}</Link>
              <ActionForm action={toggleSavedPart} submitLabel="Remove" look="quiet" className="">
                <input type="hidden" name="partId" value={row.partId} />
                <input type="hidden" name="saved" value="yes" />
              </ActionForm>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Your quote requests">
        {activity.requests.length === 0 && (
          <p className="text-sm text-slate-600">
            None yet. <Link href="/rfq/new">Request a quote</Link>.
          </p>
        )}
        <ul className="space-y-2 text-sm">
          {activity.requests.map((row) => (
            <li key={row.id}>
              {row.title} · {row.status.replaceAll('_', ' ')} · {row.createdAt.slice(0, 10)}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Your recent searches">
        {activity.searches.length === 0 && (
          <p className="text-sm text-slate-600">
            None yet. <Link href="/identify">Identify a part</Link>.
          </p>
        )}
        <ul className="space-y-2 text-sm">
          {activity.searches.map((row) => (
            <li key={row.id} className="break-words">
              {row.label.slice(0, 120)} · {row.createdAt.slice(0, 10)}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Your feedback">
        {feedback.length === 0 && (
          <p className="text-sm text-slate-600">
            None yet. <Link href="/feedback">Tell us what to improve</Link>.
          </p>
        )}
        <ul className="space-y-4 text-sm">
          {feedback.map((row) => (
            <li key={row.id} className="space-y-1">
              <p className="text-slate-600">
                {row.createdAt.slice(0, 10)} · {STATUS[row.status]}
                {row.published && ' · Shown on the site'}
              </p>
              <p className="whitespace-pre-wrap break-words">
                {row.comment || `Part match: ${row.verdict}`}
              </p>
              {row.reply && <p className="border-l-2 border-teal-700 pl-3">Our reply: {row.reply}</p>}
              <ActionForm action={deleteFeedback} submitLabel="Delete" look="quiet" className="">
                <input type="hidden" name="id" value={row.id} />
              </ActionForm>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

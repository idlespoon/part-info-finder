import { FeedbackForm } from '@/components/account/FeedbackForm';
import { FeedbackList } from '@/components/account/FeedbackList';
import { Card } from '@/components/account/fields';
import { readAccount } from '@/lib/account/identity';
import { publicFeedback } from '@/lib/account/service';
import { getPart } from '@/lib/catalog/repository';

export default async function FeedbackPage() {
  const [account, items] = await Promise.all([readAccount(), publicFeedback()]);
  const partNames = Object.fromEntries(
    items.flatMap((item) => {
      const part = item.partId ? getPart(item.partId) : undefined;
      return part ? [[part.id, part.title]] : [];
    })
  );
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold text-navy-800">Feedback</h1>
      <Card title="Tell us what to improve">
        <FeedbackForm signedIn={Boolean(account)} />
      </Card>
      {items.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-navy-800">What people have told us</h2>
          <p className="text-sm text-slate-600">
            We choose which comments appear here, from people who agreed to show them.
          </p>
          <FeedbackList items={items} partNames={partNames} />
        </section>
      )}
    </div>
  );
}

import Link from 'next/link';
import { Card } from '@/components/account/fields';
import { MIN_AGE_MONTHS, MIN_CONTRIBUTORS } from '@/lib/account/prices';

export default function PrivacyNoticePage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold text-navy-800">How we use your information</h1>
      <Card title="Your account">
        <p className="text-sm">
          We store your email address and whatever you add to your profile. Your name and trade appear on the
          site only if you turn that on, and only beside feedback you allowed us to show.
        </p>
      </Card>
      <Card title="Material costs">
        <p className="text-sm">
          Costs you add are visible only to you, unless you turn on cost sharing and tick the box to share that
          cost. We use shared costs to show one typical price to signed-in members, including paying members.
          We show it only when at least {MIN_CONTRIBUTORS} members have shared a price for the same part, and only
          from purchases more than {MIN_AGE_MONTHS} months old. Site administrators can see shared costs, but the
          page they use leaves out your name, company and supplier.
        </p>
      </Card>
      <Card title="Feedback">
        <p className="text-sm">
          We read all feedback. We show a comment on the site only if you allowed it. We email you about it only
          if you allowed that.
        </p>
      </Card>
      <Card title="Your choices">
        <p className="text-sm">
          In <Link href="/account/privacy">Privacy and data</Link> you can stop sharing costs, download your data
          and delete it. If you delete it, we keep the record of your consent choices.
        </p>
      </Card>
    </div>
  );
}

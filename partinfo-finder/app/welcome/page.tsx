import Link from 'next/link';
import { completeWelcome } from '../account/actions';
import { ActionForm } from '@/components/account/ActionForm';
import { Card, Checkbox } from '@/components/account/fields';
import { ProfileFields } from '@/components/account/ProfileFields';
import { COST_SHARING_CONSENT } from '@/lib/account/consent';
import { safeNextPath } from '@/lib/account/forms';
import { readAccount } from '@/lib/account/identity';
import { hasCostConsent } from '@/lib/account/service';
import { accountStore } from '@/lib/account/store';
import { signInRedirectUrl } from '@/lib/auth/redirect';

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const account = await readAccount();
  if (!account) {
    return (
      <p>
        <Link href={signInRedirectUrl('/account')}>Sign in</Link> to set up your account.
      </p>
    );
  }
  const { next } = await searchParams;
  const [profile, consented] = await Promise.all([
    accountStore().getProfile(account.userId),
    hasCostConsent(account.userId),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-semibold text-navy-800">Set up your account</h1>
      <ActionForm action={completeWelcome} submitLabel="Finish" className="space-y-6">
        <input type="hidden" name="next" value={safeNextPath([next].flat()[0])} />
        <Card title="About you">
          <p className="text-sm text-slate-600">All optional. You can change these later.</p>
          <ProfileFields profile={profile} />
        </Card>
        <Card title="Share what you pay for materials">
          <p className="text-sm">
            Members can pool their material costs so everyone can see a typical price. This is optional, and
            the site works the same if you leave it off. You can turn it off at any time in your account.
          </p>
          <Checkbox name="costSharing" defaultChecked={consented}>
            {COST_SHARING_CONSENT.wording}
          </Checkbox>
          <p className="text-sm">
            <Link href="/privacy">How we use your information</Link>
          </p>
        </Card>
      </ActionForm>
    </div>
  );
}

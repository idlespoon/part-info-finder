import { changeCostSharing, deleteAccountData } from '../actions';
import { ActionForm } from '@/components/account/ActionForm';
import { Card, Checkbox } from '@/components/account/fields';
import { COST_SHARING_CONSENT } from '@/lib/account/consent';
import { readAccount } from '@/lib/account/identity';
import { accountStore } from '@/lib/account/store';

export default async function PrivacyPage() {
  const account = await readAccount();
  if (!account) return null;
  const latest = await accountStore().latestConsent(account.userId, 'cost_sharing');
  const on = Boolean(latest?.granted);

  return (
    <>
      <Card title="Cost sharing">
        <p className="text-sm">
          Cost sharing is <strong>{on ? 'on' : 'off'}</strong>
          {latest && ` since ${latest.createdAt.slice(0, 10)}`}. Turning it off stops every cost you shared
          from being used, straight away.
        </p>
        <ActionForm key={String(on)} action={changeCostSharing} submitLabel="Save choice">
          <Checkbox name="costSharing" defaultChecked={on}>
            {COST_SHARING_CONSENT.wording}
          </Checkbox>
        </ActionForm>
      </Card>
      <Card title="Download your data">
        <p className="text-sm">
          Your profile, saved parts, costs, feedback and consent history in one file.{' '}
          <a href="/api/account/export" download>
            Download
          </a>
        </p>
      </Card>
      <Card title="Delete your data">
        <p className="text-sm">
          This deletes your profile, saved parts, costs and feedback for good. We keep the record of your
          consent choices. Quote requests and part searches are not deleted here, and your sign-in stays active.
        </p>
        <ActionForm action={deleteAccountData} submitLabel="Delete my data" look="danger" resetOnSuccess>
          <Checkbox name="confirm" required>
            I understand this cannot be undone.
          </Checkbox>
        </ActionForm>
      </Card>
    </>
  );
}

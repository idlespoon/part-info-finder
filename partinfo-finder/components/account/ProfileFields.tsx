import type { AccountProfile } from '@/lib/account/types';
import { Checkbox, Field } from './fields';

export function ProfileFields({ profile }: { profile: AccountProfile | null }) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Name" name="displayName" maxLength={80} autoComplete="name" defaultValue={profile?.displayName || ''} />
        <Field label="Company" name="company" maxLength={120} autoComplete="organization" defaultValue={profile?.company || ''} />
        <Field label="Trade or role" name="trade" maxLength={80} placeholder="Electrician, estimator, maintenance" defaultValue={profile?.trade || ''} />
        <Field label="City or region" name="region" maxLength={80} placeholder="Cleveland, OH" defaultValue={profile?.region || ''} />
      </div>
      <Checkbox name="isPublic" defaultChecked={profile?.isPublic || false}>
        Show my name and trade beside feedback I allow on the site. Your company and region stay private.
      </Checkbox>
    </>
  );
}

import Link from 'next/link';
import { canAccessAdmin, supplierRoleRestricted } from '@/lib/auth/access';
import { readClerkUser } from '@/lib/auth/session';
import { clerkConfigured } from '@/lib/config';
import { getAppUser, listRfqs } from '@/lib/store/persist';

export default async function AdminPage() {
  if (!clerkConfigured()) {
    return (
      <p>
        Administration is unavailable until Clerk is configured. Local demonstration does not expose
        an admin console.
      </p>
    );
  }

  const clerk = await readClerkUser();
  const user = clerk.userId ? await getAppUser(clerk.userId) : undefined;
  if (!clerk.userId) {
    return <p>Sign in with an administrator account to review RFQs.</p>;
  }
  if (supplierRoleRestricted(user?.role) || !canAccessAdmin(clerk.userId, user?.role)) {
    return <p>Administrator access required.</p>;
  }

  const rfqs = await listRfqs();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold text-navy-800">RFQ administration</h1>
      <p>
        <Link href="/admin/feedback">Review feedback and shared costs</Link>
      </p>
      <p className="text-sm text-slate-600">
        Demonstration RFQs stay labeled. This page is restricted to configured administrators.
      </p>
      <ul className="space-y-2">
        {rfqs.map((rfq) => (
          <li key={rfq.id} className="rounded-md border border-slate-200 bg-white p-3 text-sm">
            {rfq.title} · {rfq.status} · {rfq.isDemo ? 'Demo' : 'Unverified'}
          </li>
        ))}
      </ul>
    </div>
  );
}

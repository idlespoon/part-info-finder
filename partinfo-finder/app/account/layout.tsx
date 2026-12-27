import Link from 'next/link';
import type { ReactNode } from 'react';
import { readAccount } from '@/lib/account/identity';
import { signInRedirectUrl } from '@/lib/auth/redirect';
import { clerkConfigured } from '@/lib/config';

export default async function AccountLayout({ children }: { children: ReactNode }) {
  if (!(await readAccount())) {
    return clerkConfigured() ? (
      <p>
        <Link href={signInRedirectUrl('/account')}>Sign in</Link> to see your account.
      </p>
    ) : (
      <p>Accounts are not available yet.</p>
    );
  }
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold text-navy-800">Your account</h1>
      <nav aria-label="Account" className="flex flex-wrap gap-4 text-sm">
        <Link href="/account">Overview</Link>
        <Link href="/account/costs">Material costs</Link>
        <Link href="/account/privacy">Privacy and data</Link>
      </nav>
      {children}
    </div>
  );
}

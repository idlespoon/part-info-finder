import Link from 'next/link';
import { Suspense } from 'react';
import { Show, SignInButton, UserButton } from '@clerk/nextjs';
import { demoAccountsEnabled } from '@/lib/account/identity';
import { clerkConfigured } from '@/lib/config';

export function SiteHeader() {
  const clerk = clerkConfigured();
  return (
    <header className="border-b border-navy-800/10 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
        <Link href="/" className="text-lg font-semibold tracking-tight text-navy-800 no-underline">
          PartIntel
        </Link>
        <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <Link href="/identify">Identify</Link>
          <Link href="/search">Catalog search</Link>
          <Link href="/compare">Compare</Link>
          <Link href="/rfq/new">RFQ</Link>
          <Link href="/feedback">Feedback</Link>
          {demoAccountsEnabled() ? <Link href="/account">Account</Link> : null}
          {clerk ? (
            <Suspense fallback={<span className="text-slate-500">Account</span>}>
              <Show when="signed-out">
                <SignInButton />
              </Show>
              <Show when="signed-in">
                <Link href="/account">Account</Link>
                <UserButton />
              </Show>
            </Suspense>
          ) : null}
        </nav>
      </div>
    </header>
  );
}

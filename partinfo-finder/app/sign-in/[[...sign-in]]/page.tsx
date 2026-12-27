import { Suspense } from 'react';
import { SignIn } from '@clerk/nextjs';
import { welcomeUrl } from '@/lib/account/forms';
import { clerkConfigured } from '@/lib/config';

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect_url?: string | string[] }>;
}) {
  if (!clerkConfigured()) {
    return (
      <p>
        Clerk keys are not configured in this local environment. Identification remains available
        without an account.
      </p>
    );
  }
  const { redirect_url: next } = await searchParams;
  return (
    <Suspense fallback={<p>Loading sign-in…</p>}>
      <SignIn signUpForceRedirectUrl={welcomeUrl([next].flat()[0])} />
    </Suspense>
  );
}

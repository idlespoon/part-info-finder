import { Suspense } from 'react';
import { SignUp } from '@clerk/nextjs';
import { welcomeUrl } from '@/lib/account/forms';
import { clerkConfigured } from '@/lib/config';

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect_url?: string | string[] }>;
}) {
  if (!clerkConfigured()) {
    return <p>Clerk keys are not configured in this local environment.</p>;
  }
  const { redirect_url: next } = await searchParams;
  return (
    <Suspense fallback={<p>Loading sign-up…</p>}>
      <SignUp forceRedirectUrl={welcomeUrl([next].flat()[0])} />
    </Suspense>
  );
}

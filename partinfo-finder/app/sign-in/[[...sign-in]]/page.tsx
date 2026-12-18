import { Suspense } from 'react';
import { SignIn } from '@clerk/nextjs';
import { clerkConfigured } from '@/lib/config';

export default function SignInPage() {
  if (!clerkConfigured()) {
    return (
      <p>
        Clerk keys are not configured in this local environment. Identification remains available
        without an account.
      </p>
    );
  }
  return (
    <Suspense fallback={<p>Loading sign-in…</p>}>
      <SignIn />
    </Suspense>
  );
}

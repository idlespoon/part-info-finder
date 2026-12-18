import { SignUp } from '@clerk/nextjs';
import { clerkConfigured } from '@/lib/config';

export default function SignUpPage() {
  if (!clerkConfigured()) {
    return <p>Clerk keys are not configured in this local environment.</p>;
  }
  return <SignUp />;
}

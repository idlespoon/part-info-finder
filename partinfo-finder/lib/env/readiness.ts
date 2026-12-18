export interface PreviewReadiness {
  databaseConfigured: boolean;
  clerkConfigured: boolean;
  paidAiAuthorized: boolean;
  missing: string[];
}

export function inspectPreviewReadiness(
  env: Record<string, string | undefined> = process.env
): PreviewReadiness {
  const missing: string[] = [];
  if (!env.DATABASE_URL) missing.push('DATABASE_URL');
  if (!env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) missing.push('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY');
  if (!env.CLERK_SECRET_KEY) missing.push('CLERK_SECRET_KEY');
  return {
    databaseConfigured: Boolean(env.DATABASE_URL),
    clerkConfigured: Boolean(env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && env.CLERK_SECRET_KEY),
    paidAiAuthorized: env.PARTINTEL_PAID_AI_AUTHORIZED === 'true',
    missing,
  };
}

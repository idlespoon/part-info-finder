import { IdentifyWorkspace } from '@/components/IdentifyWorkspace';
import { readAccount } from '@/lib/account/identity';
import { clerkConfigured } from '@/lib/config';

export default async function IdentifyPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const mode =
    params.mode === 'photo' || params.mode === 'part-number' || params.mode === 'document'
      ? params.mode
      : params.mode === 'describe'
        ? 'describe'
        : null;
  return (
    <IdentifyWorkspace
      initialMode={mode}
      clerkEnabled={clerkConfigured()}
      signedIn={Boolean(await readAccount())}
    />
  );
}

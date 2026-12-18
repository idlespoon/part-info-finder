import { IdentifyWorkspace } from '@/components/IdentifyWorkspace';

export default async function IdentifyPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const mode =
    params.mode === 'photo' || params.mode === 'part-number' || params.mode === 'document'
      ? params.mode
      : 'describe';
  return <IdentifyWorkspace initialMode={mode} />;
}

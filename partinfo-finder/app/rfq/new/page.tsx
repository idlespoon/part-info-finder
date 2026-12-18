import { RfqComposer } from '@/components/RfqComposer';
import { clerkConfigured } from '@/lib/config';

export default function NewRfqPage() {
  return <RfqComposer clerkEnabled={clerkConfigured()} />;
}

'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@clerk/nextjs';
import {
  RFQ_DRAFT_KEY,
  createRfqDraft,
  parseRfqDraft,
  serializeRfqDraft,
  type RfqDraft,
} from '@/lib/rfq/draft';
import { signInRedirectUrl } from '@/lib/auth/redirect';
import { USER_ERRORS } from '@/lib/errors/user-facing';

interface RfqComposerProps {
  clerkEnabled: boolean;
  initialDraft?: Partial<RfqDraft>;
  heading?: string;
}

function ClerkAwareComposer(props: RfqComposerProps) {
  const { isSignedIn, isLoaded } = useAuth();
  return <RfqComposerInner {...props} signedIn={Boolean(isSignedIn)} authLoaded={isLoaded} />;
}

function RfqComposerInner({
  clerkEnabled,
  initialDraft,
  heading = 'Request a quote',
  signedIn,
  authLoaded,
}: RfqComposerProps & { signedIn: boolean; authLoaded: boolean }) {
  const [email, setEmail] = useState(initialDraft?.contactEmail || '');
  const [notes, setNotes] = useState(initialDraft?.notes || '');
  const [title, setTitle] = useState(initialDraft?.title || 'Manual RFQ');
  const [quantity, setQuantity] = useState(initialDraft?.quantity || 1);
  const [partId, setPartId] = useState(initialDraft?.partId);
  const [offeringId, setOfferingId] = useState(initialDraft?.offeringId);
  const [sessionId, setSessionId] = useState(initialDraft?.sessionId);
  const [evidenceFileIds, setEvidenceFileIds] = useState(initialDraft?.evidenceFileIds || []);
  const [message, setMessage] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const draft = useMemo(
    () =>
      createRfqDraft({
        title,
        notes,
        contactEmail: email,
        quantity,
        partId,
        offeringId,
        sessionId,
        evidenceFileIds,
      }),
    [title, notes, email, quantity, partId, offeringId, sessionId, evidenceFileIds]
  );

  useEffect(() => {
    const stored = parseRfqDraft(window.sessionStorage.getItem(RFQ_DRAFT_KEY));
    if (!stored) {
      setHydrated(true);
      return;
    }
    setEmail(stored.contactEmail);
    setNotes(stored.notes);
    setTitle(stored.title);
    setQuantity(stored.quantity);
    setPartId(stored.partId);
    setOfferingId(stored.offeringId);
    setSessionId(stored.sessionId);
    setEvidenceFileIds(stored.evidenceFileIds || []);
    setRestored(true);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.sessionStorage.setItem(RFQ_DRAFT_KEY, serializeRfqDraft(draft));
  }, [draft, hydrated]);

  async function submitDraft() {
    setMessage(null);
    if (!email.trim()) {
      setMessage('Enter a contact email before submitting an RFQ.');
      return;
    }
    if (clerkEnabled && !signedIn) {
      window.sessionStorage.setItem(RFQ_DRAFT_KEY, serializeRfqDraft(draft));
      window.location.href = signInRedirectUrl();
      return;
    }

    try {
      const response = await fetch('/api/rfq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          notes,
          contactEmail: email,
          quantity,
          partId,
          offeringId,
          sessionId,
          evidenceFileIds,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(
          response.status === 401
            ? USER_ERRORS.authRequired
            : data.error || USER_ERRORS.rfqSubmitFailed
        );
        return;
      }
      window.sessionStorage.removeItem(RFQ_DRAFT_KEY);
      setMessage(`RFQ submitted for the signed-in buyer. Reference ${data.rfq.id}.`);
    } catch {
      setMessage(USER_ERRORS.rfqSubmitFailed);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submitDraft();
      }}
      className="max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-5"
    >
      <h1 className="text-3xl font-semibold text-navy-800">{heading}</h1>
      <p className="text-sm text-slate-600">
        You can prepare this request before signing in. Final submission requires a signed-in buyer
        account when authentication is configured.
      </p>
      {restored && (
        <p className="rounded-md bg-teal-50 p-3 text-sm text-teal-900">
          Your draft was restored. Confirm the buyer details before submitting.
        </p>
      )}
      {clerkEnabled && authLoaded && signedIn && restored && (
        <p className="text-sm text-slate-700">
          You are signed in. Submitting will attach this RFQ to your buyer account.
        </p>
      )}
      <label className="block text-sm font-medium">
        Contact email
        <input
          className="mt-1 w-full rounded-md border border-slate-300 p-2"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </label>
      <label className="block text-sm font-medium">
        Quantity
        <input
          className="mt-1 w-full rounded-md border border-slate-300 p-2"
          type="number"
          min={1}
          value={quantity}
          onChange={(event) => setQuantity(Number(event.target.value) || 1)}
        />
      </label>
      <label className="block text-sm font-medium">
        Notes
        <textarea
          className="mt-1 w-full rounded-md border border-slate-300 p-2"
          rows={4}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>
      <button className="rounded-md bg-teal-700 px-4 py-2 text-white" type="submit">
        {clerkEnabled && !signedIn ? 'Save draft and sign in to submit' : 'Submit RFQ'}
      </button>
      {message && <p className="text-sm">{message}</p>}
    </form>
  );
}

export function RfqComposer(props: RfqComposerProps) {
  if (props.clerkEnabled) {
    return <ClerkAwareComposer {...props} />;
  }
  return <RfqComposerInner {...props} signedIn={false} authLoaded={true} />;
}

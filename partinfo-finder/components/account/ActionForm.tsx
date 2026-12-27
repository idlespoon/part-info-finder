'use client';

import { useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import type { FormResult } from '@/lib/account/types';

/** Submits to a server action and keeps what was typed if the action reports a problem. */
export function ActionForm({
  action,
  submitLabel,
  children,
  className = 'space-y-4',
  look = 'primary',
  resetOnSuccess = false,
}: {
  action: (form: FormData) => Promise<FormResult>;
  submitLabel: string;
  children?: ReactNode;
  className?: string;
  look?: 'primary' | 'quiet' | 'danger';
  resetOnSuccess?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<FormResult | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setResult(null);
    startTransition(async () => {
      try {
        const next = await action(form);
        // A redirecting action returns nothing; the page is already changing.
        if (!next) return;
        setResult(next);
        if (next.ok && resetOnSuccess) formRef.current?.reset();
      } catch (error) {
        // Next.js signals a redirect by throwing, and must receive it.
        if (error && typeof error === 'object' && 'digest' in error) throw error;
        setResult({ ok: false, message: "We couldn't reach the site. Please try again." });
      }
    });
  }

  const button = {
    primary: 'rounded-md bg-teal-700 px-4 py-2 font-medium text-white disabled:opacity-60',
    quiet: 'text-sm text-teal-700 underline disabled:opacity-60',
    danger: 'rounded-md border border-red-700 px-4 py-2 font-medium text-red-800 disabled:opacity-60',
  }[look];

  return (
    <form ref={formRef} onSubmit={submit} className={className}>
      {children}
      <button type="submit" disabled={pending} className={button}>
        {pending ? 'Saving…' : submitLabel}
      </button>
      <p role="status" className={`text-sm ${result?.ok ? 'text-teal-800' : 'text-red-800'}`}>
        {result?.message}
      </p>
    </form>
  );
}

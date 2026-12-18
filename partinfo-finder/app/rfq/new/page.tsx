'use client';

import { useState } from 'react';

export default function NewRfqPage() {
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch('/api/rfq', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Manual RFQ',
        notes,
        contactEmail: email,
        quantity: 1,
      }),
    });
    const data = await response.json();
    setMessage(response.ok ? `RFQ submitted. Reference ${data.rfq.id}.` : data.error);
  }

  return (
    <form onSubmit={submit} className="max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <h1 className="text-3xl font-semibold text-navy-800">Request a quote</h1>
      <p className="text-sm text-slate-600">
        Use this when identification is incomplete. Available evidence can be attached from the
        identify flow.
      </p>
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
        Notes
        <textarea
          className="mt-1 w-full rounded-md border border-slate-300 p-2"
          rows={4}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>
      <button className="rounded-md bg-teal-700 px-4 py-2 text-white" type="submit">
        Submit RFQ
      </button>
      {message && <p className="text-sm">{message}</p>}
    </form>
  );
}

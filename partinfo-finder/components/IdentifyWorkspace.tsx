'use client';

import Link from 'next/link';
import { FeedbackForm } from '@/components/account/FeedbackForm';
import { useMemo, useState } from 'react';
import { clarificationProgress } from '@/lib/clarify/engine';
import { formatSpecification, readableEvidenceKind, readableFieldLabel } from '@/lib/format/labels';
import {
  IDENTIFY_OPTIONS,
  fieldsForModes,
  type IdentifyMode,
} from '@/lib/identify/workspace';
import { RFQ_DRAFT_KEY, createRfqDraft, serializeRfqDraft } from '@/lib/rfq/draft';
import { USER_ERRORS } from '@/lib/errors/user-facing';
import type { IdentifySession } from '@/lib/types';

interface SourcingOffer {
  offering: {
    id: string;
    priceCents: number | null;
    leadTimeDays: number | null;
    isDemo: boolean;
    verificationStatus: string;
  };
  supplier: { id: string; name: string; website: string | null; isDemo: boolean } | null;
  missingPrice: boolean;
  missingDelivery: boolean;
  verificationLabel?: string;
  confirmedLiveOffer?: boolean;
}

interface SessionPayload {
  session: IdentifySession;
  sourcing: Array<{
    match: IdentifySession['matches'][number];
    offers: SourcingOffer[];
    catalogRecord?: {
      canonicalProductId: string;
      manufacturer: string;
      manufacturerPartNumber: string;
      productCategory: string;
      verificationStatus: string;
      specifications?: Record<string, string>;
      dataFreshness: { status: string; source: string; asOf: string | null };
      sourceReferences: Array<{ citation: string }>;
    };
  }>;
}

export function IdentifyWorkspace({
  initialMode,
  clerkEnabled,
  signedIn = false,
}: {
  initialMode: IdentifyMode | null;
  clerkEnabled: boolean;
  signedIn?: boolean;
}) {
  const [modes, setModes] = useState<IdentifyMode[]>(initialMode ? [initialMode] : []);
  const [text, setText] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [equipment, setEquipment] = useState('');
  const [characteristics, setCharacteristics] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [fileIds, setFileIds] = useState<string[]>([]);
  const [fileNames, setFileNames] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<SessionPayload | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [unknowns, setUnknowns] = useState<Record<string, boolean>>({});
  const [rfqEmail, setRfqEmail] = useState('');
  const [rfqMessage, setRfqMessage] = useState<string | null>(null);

  const fields = useMemo(() => fieldsForModes(modes), [modes]);
  const progress = payload?.session.interpretation
    ? clarificationProgress(payload.session.interpretation, payload.session.answers)
    : null;

  function toggleMode(mode: IdentifyMode) {
    setModes((current) =>
      current.includes(mode) ? current.filter((item) => item !== mode) : [...current, mode]
    );
  }

  async function uploadFiles(files: FileList | null, kind: 'image' | 'document') {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.set('kind', kind);
      Array.from(files).forEach((file) => form.append('files', file));
      const response = await fetch('/api/uploads', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || USER_ERRORS.uploadFailed);
      setFileIds((current) => [...current, ...data.files.map((file: { id: string }) => file.id)]);
      setFileNames((current) => [
        ...current,
        ...data.files.map((file: { originalName: string }) => file.originalName),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : USER_ERRORS.uploadFailed);
    } finally {
      setBusy(false);
    }
  }

  async function submitIdentify() {
    setBusy(true);
    setError(null);
    setRfqMessage(null);
    try {
      const response = await fetch('/api/identify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, partNumber, equipment, characteristics, dimensions, fileIds }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          response.status >= 500 ? USER_ERRORS.identificationFailed : data.error || USER_ERRORS.identificationFailed
        );
      }
      const detail = await fetch(`/api/identify/${data.session.id}`);
      const detailJson = await detail.json();
      if (!detail.ok) throw new Error(detailJson.error || USER_ERRORS.identificationFailed);
      setPayload(detailJson);
    } catch (err) {
      setError(err instanceof Error ? err.message : USER_ERRORS.identificationFailed);
    } finally {
      setBusy(false);
    }
  }

  async function submitClarification() {
    if (!payload) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/identify/${payload.session.id}/clarify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers: payload.session.questions.map((question) => ({
            questionId: question.id,
            field: question.field,
            value: unknowns[question.id] ? null : answers[question.id] || null,
            unknown: Boolean(unknowns[question.id]),
          })),
          fileIds,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || USER_ERRORS.clarificationFailed);
      const detail = await fetch(`/api/identify/${payload.session.id}`);
      setPayload(await detail.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : USER_ERRORS.clarificationFailed);
    } finally {
      setBusy(false);
    }
  }

  async function refer(offeringId: string) {
    const response = await fetch('/api/referrals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ offeringId }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || USER_ERRORS.referralFailed);
      return;
    }
    setRfqMessage(data.notice);
  }

  function prepareRfq(partId?: string, offeringId?: string) {
    if (!payload) return;
    const draft = createRfqDraft({
      title: 'Identification RFQ',
      notes: text || partNumber || 'Submitted with available identification evidence.',
      contactEmail: rfqEmail,
      quantity: 1,
      partId,
      offeringId,
      sessionId: payload.session.id,
      evidenceFileIds: fileIds,
    });
    window.sessionStorage.setItem(RFQ_DRAFT_KEY, serializeRfqDraft(draft));
    window.location.href = clerkEnabled ? '/rfq/new?resume=1' : '/rfq/new?resume=1';
  }

  const userFacts =
    payload?.session.interpretation?.observedFacts.filter((item) => item.kind === 'user_provided') || [];
  const extractedFacts =
    payload?.session.interpretation?.observedFacts.filter((item) => item.kind === 'extracted_source') || [];
  const hypotheses = payload?.session.interpretation?.inferences || [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold text-navy-800">What are you trying to find?</h1>
        <p className="mt-2 text-slate-600">
          Start with whatever you have. You can combine photos, descriptions, part numbers, and
          documents. Technical terms are optional.
        </p>
      </div>

      <section className="grid gap-3 md:grid-cols-2">
        {IDENTIFY_OPTIONS.map((option) => {
          const selected = modes.includes(option.id);
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => toggleMode(option.id)}
              className={`rounded-xl border p-5 text-left ${
                selected ? 'border-teal-700 bg-teal-50' : 'border-slate-200 bg-white'
              }`}
            >
              <h2 className="text-lg font-semibold text-navy-800">{option.title}</h2>
              <p className="mt-2 text-sm text-slate-600">{option.body}</p>
            </button>
          );
        })}
      </section>

      {modes.length > 0 && (
        <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-2">
          {fields.description && (
            <label className="block text-sm font-medium md:col-span-2">
              Description
              <textarea
                className="mt-1 w-full rounded-md border border-slate-300 p-2"
                rows={4}
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="Example: round metal ring from a conveyor roller, about 2 inches across"
              />
            </label>
          )}
          {fields.partNumber && (
            <label className="block text-sm font-medium">
              Part number
              <input
                className="mt-1 w-full rounded-md border border-slate-300 p-2"
                value={partNumber}
                onChange={(event) => setPartNumber(event.target.value)}
                placeholder="6205 or 6205-2RS"
              />
            </label>
          )}
          {fields.equipment && (
            <label className="block text-sm font-medium">
              Equipment
              <input
                className="mt-1 w-full rounded-md border border-slate-300 p-2"
                value={equipment}
                onChange={(event) => setEquipment(event.target.value)}
                placeholder="Conveyor, pump, fan..."
              />
            </label>
          )}
          {fields.characteristics && (
            <label className="block text-sm font-medium">
              Size or other characteristics
              <input
                className="mt-1 w-full rounded-md border border-slate-300 p-2"
                value={characteristics}
                onChange={(event) => setCharacteristics(event.target.value)}
                placeholder="sealed, steel, 2-bolt housing"
              />
            </label>
          )}
          {fields.dimensions && (
            <label className="block text-sm font-medium">
              Dimensions
              <input
                className="mt-1 w-full rounded-md border border-slate-300 p-2"
                value={dimensions}
                onChange={(event) => setDimensions(event.target.value)}
                placeholder="25 mm bore, 52 mm OD, 15 mm width"
              />
            </label>
          )}
          {fields.photos && (
            <label className="block text-sm font-medium">
              Photos
              <input
                className="mt-1 block w-full text-sm"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                multiple
                onChange={(event) => uploadFiles(event.target.files, 'image')}
              />
            </label>
          )}
          {fields.documents && (
            <label className="block text-sm font-medium">
              Documents
              <input
                className="mt-1 block w-full text-sm"
                type="file"
                accept="application/pdf,text/plain"
                multiple
                onChange={(event) => uploadFiles(event.target.files, 'document')}
              />
            </label>
          )}
          {fileNames.length > 0 && (
            <p className="text-sm text-slate-600 md:col-span-2">Private uploads: {fileNames.join(', ')}</p>
          )}
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={submitIdentify}
              disabled={busy}
              className="rounded-md bg-teal-700 px-4 py-2 font-medium text-white disabled:opacity-60"
            >
              Identify this part
            </button>
          </div>
        </section>
      )}

      {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {rfqMessage && <p className="rounded-md bg-teal-50 p-3 text-sm text-teal-900">{rfqMessage}</p>}

      {payload?.session.interpretation && (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-semibold text-navy-800">What we understand</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="font-medium">User-provided information</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {userFacts.length === 0 && <li>None yet</li>}
                {userFacts.map((item, index) => (
                  <li key={`${item.field}-${index}`}>
                    {readableFieldLabel(item.field)}: {item.value}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-medium">Extracted information</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {extractedFacts.length === 0 && <li>None</li>}
                {extractedFacts.map((item, index) => (
                  <li key={`${item.field}-${index}`}>
                    {readableFieldLabel(item.field)}: {item.value}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-medium">AI-generated hypotheses</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {hypotheses.length === 0 && <li>None</li>}
                {hypotheses.map((item, index) => (
                  <li key={`${item.field}-${index}`}>
                    {readableFieldLabel(item.field)}: {item.value}{' '}
                    <span className="text-slate-500">({readableEvidenceKind(item.kind)})</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-medium">Verified catalog specifications</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {payload.sourcing[0]?.catalogRecord?.specifications
                  ? Object.entries(payload.sourcing[0].catalogRecord.specifications).map(([key, value]) => {
                      const formatted = formatSpecification(key, value);
                      return (
                        <li key={key}>
                          {formatted.label}: {formatted.display}
                        </li>
                      );
                    })
                  : payload.sourcing[0]?.match.part.specs &&
                    Object.entries(payload.sourcing[0].match.part.specs).map(([key, value]) => {
                      const formatted = formatSpecification(key, value);
                      return (
                        <li key={key}>
                          {formatted.label}: {formatted.display}
                        </li>
                      );
                    })}
                {!payload.sourcing[0] && <li>No verified catalog specifications yet</li>}
              </ul>
            </div>
          </div>
          {payload.session.interpretation.safetyFlags.length > 0 && (
            <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-950">
              {payload.session.interpretation.safetyFlags.map((flag) => (
                <p key={flag}>{flag}</p>
              ))}
            </div>
          )}
          <details className="rounded-md bg-slate-50 p-3 text-sm">
            <summary className="cursor-pointer font-medium">Technical details</summary>
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-xs">
              {JSON.stringify(
                {
                  interpretation: payload.session.interpretation,
                  answers: payload.session.answers,
                },
                null,
                2
              )}
            </pre>
          </details>
        </section>
      )}

      {payload && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-semibold text-navy-800">What we still need</h2>
          {progress && <p className="mt-2 text-sm text-slate-600">{progress.label}</p>}
          {payload.session.answers.length > 0 && (
            <ul className="mt-3 list-disc pl-5 text-sm">
              {payload.session.answers.map((answer) => (
                <li key={`${answer.questionId}-${answer.field}`}>
                  {readableFieldLabel(answer.field)}:{' '}
                  {answer.unknown ? 'Unknown / Not sure' : answer.value || 'No answer'}
                </li>
              ))}
            </ul>
          )}
          {payload.session.questions.length === 0 && (
            <p className="mt-2 text-sm text-slate-600">No further questions are queued.</p>
          )}
        </section>
      )}

      {payload?.session.questions?.length ? (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-semibold text-navy-800">A couple of helpful questions</h2>
          <p className="text-sm text-slate-600">
            These questions collect missing details. They do not mean the part has been identified.
          </p>
          {payload.session.questions.map((question) => (
            <div key={question.id} className="space-y-2">
              <p className="font-medium">{question.prompt}</p>
              <p className="text-sm text-slate-600">{question.reason}</p>
              <input
                className="w-full rounded-md border border-slate-300 p-2"
                value={answers[question.id] || ''}
                disabled={Boolean(unknowns[question.id])}
                onChange={(event) =>
                  setAnswers((current) => ({ ...current, [question.id]: event.target.value }))
                }
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(unknowns[question.id])}
                  onChange={(event) =>
                    setUnknowns((current) => ({ ...current, [question.id]: event.target.checked }))
                  }
                />
                Unknown / Not sure
              </label>
            </div>
          ))}
          <button
            type="button"
            onClick={submitClarification}
            disabled={busy}
            className="rounded-md bg-navy-800 px-4 py-2 font-medium text-white"
          >
            Continue with these answers
          </button>
        </section>
      ) : null}

      {payload && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-navy-800">Possible product matches</h2>
          {payload.sourcing.length === 0 && (
            <p className="rounded-md border border-slate-200 bg-white p-4 text-sm">
              Identification is still uncertain. You can prepare an RFQ with the evidence already
              provided.
            </p>
          )}
          {payload.sourcing.map(({ match, offers, catalogRecord }) => (
            <article key={match.part.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold">
                  <Link href={`/parts/${match.part.id}`}>{match.part.title}</Link>
                </h3>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs uppercase tracking-wide">
                  {match.classification.replaceAll('_', ' ')}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {match.part.manufacturer} {match.part.partNumber}
                {match.part.isDemo ? ' · Demo catalog' : ''}
              </p>
              <ul className="mt-2 list-disc pl-5 text-sm">
                {match.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              <p className="mt-2 text-sm">
                Compatibility verified: {match.compatibilityVerified ? 'documented exact match' : 'no'}
              </p>
              {catalogRecord && (
                <p className="mt-1 text-sm text-slate-600">
                  Catalog ID {catalogRecord.canonicalProductId}. Freshness:{' '}
                  {catalogRecord.dataFreshness.status}. {catalogRecord.sourceReferences[0]?.citation}
                </p>
              )}
              <p className="mt-2 text-sm">
                <Link href={`/compare?partId=${match.part.id}`}>Compare supplier options</Link>
              </p>
              <details className="mt-3 rounded-md border border-slate-200 p-3 text-sm">
                <summary className="cursor-pointer font-medium">Is this the right part?</summary>
                <div className="mt-3">
                  <FeedbackForm partId={match.part.id} signedIn={signedIn} />
                </div>
              </details>
              <div className="mt-4 space-y-3">
                {offers.map((offer) => (
                  <div key={offer.offering.id} className="rounded-md bg-slate-50 p-3 text-sm">
                    <p className="font-medium">{offer.supplier?.name || 'Supplier unknown'}</p>
                    <p>{offer.offering.priceCents == null ? 'Price unknown' : `$${(offer.offering.priceCents / 100).toFixed(2)}`}</p>
                    <p>
                      Delivery:{' '}
                      {offer.offering.leadTimeDays == null
                        ? 'unknown'
                        : `${offer.offering.leadTimeDays} days documented`}
                    </p>
                    {offer.missingPrice && <p>Missing pricing information.</p>}
                    <p>{offer.verificationLabel || 'Confirmed supplier offer: no.'}</p>
                    {offer.offering.isDemo && <p>Demo listing only. Live inventory is not claimed.</p>}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="rounded border border-slate-300 px-3 py-1"
                        onClick={() => refer(offer.offering.id)}
                      >
                        Record referral
                      </button>
                      <button
                        type="button"
                        className="rounded border border-slate-300 px-3 py-1"
                        onClick={() => prepareRfq(match.part.id, offer.offering.id)}
                      >
                        Prepare quote request
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </article>
          ))}

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold">Next actions</h3>
            <p className="mt-2 text-sm text-slate-600">
              Prepare an RFQ with the evidence already collected. Sign-in is required before final
              submission when authentication is configured.
            </p>
            <input
              className="mt-3 w-full rounded-md border border-slate-300 p-2"
              placeholder="Contact email"
              value={rfqEmail}
              onChange={(event) => setRfqEmail(event.target.value)}
            />
            <button
              type="button"
              className="mt-3 rounded-md bg-teal-700 px-4 py-2 text-white"
              onClick={() => prepareRfq(payload.session.matches[0]?.part.id)}
            >
              Prepare RFQ
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

import { randomUUID } from 'crypto';
import { interpretInput } from '../ai/provider';
import { applyClarificationAnswers, nextClarificationQuestions } from '../clarify/engine';
import { checkIdentifyLimit, estimateIdentificationCost } from '../cost/limits';
import { matchProducts, overallMatchConfidence } from '../match/engine';
import { canAccessStoredFile } from '../auth/access';
import {
  getSession,
  getStoredFile,
  readStoredFileBytes,
  saveSession,
  saveUsage,
} from '../store/persist';
import type { ClarificationAnswer, IdentifyInput, IdentifySession } from '../types';

function newSession(ownerKey: string, input: IdentifyInput): IdentifySession {
  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    ownerKey,
    createdAt: now,
    updatedAt: now,
    input,
    interpretation: null,
    questions: [],
    answers: [],
    matches: [],
    status: 'collecting',
    usage: null,
  };
}

export async function runIdentification(
  ownerKey: string,
  input: IdentifyInput,
  clerkUserId: string | null = null
): Promise<IdentifySession> {
  const limit = checkIdentifyLimit(ownerKey);
  if (!limit.ok) {
    throw new Error('Identification request limit reached. Try again later.');
  }

  const session = newSession(ownerKey, input);
  session.clerkUserId = clerkUserId;
  const files = (
    await Promise.all(
      (input.fileIds || []).map(async (id) => {
        const file = await getStoredFile(id);
        if (!file || !canAccessStoredFile(file, ownerKey, clerkUserId)) return null;
        return { ...file, bytes: await readStoredFileBytes(file) };
      })
    )
  ).filter((file): file is NonNullable<typeof file> => Boolean(file));

  const interpretation = await interpretInput({ input, files });
  const questions = nextClarificationQuestions(interpretation);
  const matches = matchProducts(interpretation);
  const confidence = overallMatchConfidence(matches);

  session.interpretation = interpretation;
  session.questions = questions;
  session.matches = matches;
  session.status =
    questions.length > 0 && confidence !== 'exact_documented_match'
      ? 'needs_clarification'
      : matches.length
        ? 'matched'
        : 'uncertain';
  session.usage = {
    id: randomUUID(),
    sessionId: session.id,
    ownerKey,
    mode: interpretation.mode,
    provider: interpretation.provider,
    requestCount: 1,
    estimatedCostUsd: estimateIdentificationCost(interpretation.mode, 1),
    createdAt: new Date().toISOString(),
  };
  session.updatedAt = new Date().toISOString();
  const saved = await saveSession(session);
  await saveUsage(session.usage);
  return saved;
}

export async function continueIdentification(
  ownerKey: string,
  sessionId: string,
  answers: ClarificationAnswer[],
  extraFileIds: string[] = [],
  clerkUserId: string | null = null
): Promise<IdentifySession> {
  const session = await getSession(sessionId);
  if (!session || !canAccessStoredFile(session, ownerKey, clerkUserId)) {
    throw new Error('Identification session not found.');
  }

  const extraFiles = (
    await Promise.all(
      extraFileIds.map(async (id) => {
        const file = await getStoredFile(id);
        return file && canAccessStoredFile(file, ownerKey, clerkUserId) ? file : null;
      })
    )
  ).filter((file): file is NonNullable<typeof file> => Boolean(file));

  const mergedInput: IdentifyInput = {
    ...session.input,
    fileIds: [...new Set([...(session.input.fileIds || []), ...extraFiles.map((file) => file.id)])],
    text: [session.input.text, ...answers.filter((answer) => answer.value).map((answer) => answer.value)]
      .filter(Boolean)
      .join('\n'),
    dimensions:
      answers.find((answer) => answer.field === 'basic_size_or_dimensions' && answer.value)?.value ||
      session.input.dimensions,
  };

  const files = (
    await Promise.all(
      (mergedInput.fileIds || []).map(async (id) => {
        const file = await getStoredFile(id);
        if (!file || !canAccessStoredFile(file, ownerKey, clerkUserId)) return null;
        return { ...file, bytes: await readStoredFileBytes(file) };
      })
    )
  ).filter((file): file is NonNullable<typeof file> => Boolean(file));

  const fresh = await interpretInput({ input: mergedInput, files });
  const interpretation = applyClarificationAnswers(fresh, [...session.answers, ...answers]);
  const questions = nextClarificationQuestions(interpretation, [...session.answers, ...answers]);
  const matches = matchProducts(interpretation);
  const confidence = overallMatchConfidence(matches);

  session.input = mergedInput;
  session.answers = [...session.answers, ...answers];
  session.interpretation = interpretation;
  session.questions = questions;
  session.matches = matches;
  session.status =
    questions.length > 0 && confidence !== 'exact_documented_match'
      ? 'needs_clarification'
      : matches.length
        ? 'matched'
        : 'uncertain';
  session.updatedAt = new Date().toISOString();
  return saveSession(session);
}

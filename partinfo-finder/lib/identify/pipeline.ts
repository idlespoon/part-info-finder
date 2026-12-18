import { randomUUID } from 'crypto';
import { interpretInput } from '../ai/provider';
import { applyClarificationAnswers, nextClarificationQuestions } from '../clarify/engine';
import { checkIdentifyLimit, estimateIdentificationCost } from '../cost/limits';
import { matchProducts, overallMatchConfidence } from '../match/engine';
import {
  getSession,
  getStoredFile,
  readStoredFileBytes,
  saveSession,
  saveUsage,
} from '../store/local-store';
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

export async function runIdentification(ownerKey: string, input: IdentifyInput): Promise<IdentifySession> {
  const limit = checkIdentifyLimit(ownerKey);
  if (!limit.ok) {
    throw new Error('Identification request limit reached. Try again later.');
  }

  const session = newSession(ownerKey, input);
  const files = (input.fileIds || [])
    .map((id) => getStoredFile(id))
    .filter((file): file is NonNullable<typeof file> => Boolean(file && file.ownerKey === ownerKey))
    .map((file) => ({ ...file, bytes: readStoredFileBytes(file) }));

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
  saveUsage(session.usage);
  return saveSession(session);
}

export async function continueIdentification(
  ownerKey: string,
  sessionId: string,
  answers: ClarificationAnswer[],
  extraFileIds: string[] = []
): Promise<IdentifySession> {
  const session = getSession(sessionId);
  if (!session || session.ownerKey !== ownerKey) {
    throw new Error('Identification session not found.');
  }

  const extraFiles = extraFileIds
    .map((id) => getStoredFile(id))
    .filter((file): file is NonNullable<typeof file> => Boolean(file && file.ownerKey === ownerKey));

  const mergedInput: IdentifyInput = {
    ...session.input,
    fileIds: [...new Set([...(session.input.fileIds || []), ...extraFiles.map((file) => file.id)])],
    text: [session.input.text, ...answers.filter((answer) => answer.value).map((answer) => answer.value)]
      .filter(Boolean)
      .join('\n'),
  };

  const files = (mergedInput.fileIds || [])
    .map((id) => getStoredFile(id))
    .filter((file): file is NonNullable<typeof file> => Boolean(file && file.ownerKey === ownerKey))
    .map((file) => ({ ...file, bytes: readStoredFileBytes(file) }));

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

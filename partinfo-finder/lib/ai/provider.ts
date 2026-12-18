import { aiMode, paidAiAuthorized } from '../config';
import { interpretDemo, type InterpreterContext } from './demo-interpreter';
import { parseInterpretation } from './schema';
import type { InterpretationResult } from '../types';

export class PaidAiNotAuthorizedError extends Error {
  constructor() {
    super('Paid AI APIs are disabled until the founder authorizes them.');
    this.name = 'PaidAiNotAuthorizedError';
  }
}

export interface AiProvider {
  name: string;
  interpret(context: InterpreterContext): Promise<InterpretationResult>;
}

export const demoProvider: AiProvider = {
  name: 'partintel-demo-interpreter',
  async interpret(context) {
    return interpretDemo(context);
  },
};

async function interpretWithPaidProvider(context: InterpreterContext): Promise<InterpretationResult> {
  if (!paidAiAuthorized()) {
    throw new PaidAiNotAuthorizedError();
  }
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('Paid AI mode is authorized but no provider key is configured.');
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.PARTINTEL_AI_MODEL || 'gpt-4o-mini',
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'Extract industrial part identification facts as JSON matching schema 0.3.0. Do not invent part numbers, specs, prices, inventory, or compatibility. Distinguish observed facts from inferences. Set inventedSpecifications to false.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            text: context.input,
            files: context.files.map((file) => ({
              id: file.id,
              name: file.originalName,
              kind: file.kind,
              mimeType: file.mimeType,
            })),
          }),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error('Paid AI provider request failed.');
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error('Paid AI provider returned an empty response.');
  const parsed = parseInterpretation(JSON.parse(content));
  return { ...parsed, mode: 'paid', inventedSpecifications: false };
}

export const paidProvider: AiProvider = {
  name: process.env.PARTINTEL_AI_PROVIDER || 'openai-compatible',
  interpret: interpretWithPaidProvider,
};

export function getAiProvider(): AiProvider {
  if (aiMode() === 'paid') {
    if (!paidAiAuthorized()) {
      throw new PaidAiNotAuthorizedError();
    }
    return paidProvider;
  }
  return demoProvider;
}

export async function interpretInput(context: InterpreterContext): Promise<InterpretationResult> {
  const provider = getAiProvider();
  return provider.interpret(context);
}

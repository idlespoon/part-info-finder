import { NextResponse } from 'next/server';
import { readOwnerKey } from '@/lib/auth/owner';
import { readClerkUser } from '@/lib/auth/session';
import { continueIdentification } from '@/lib/identify/pipeline';
import { logServerError, USER_ERRORS } from '@/lib/errors/user-facing';
import type { ClarificationAnswer } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(
  request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const ownerKey = await readOwnerKey();
  const clerk = await readClerkUser();
  if (!ownerKey && !clerk.userId) {
    return NextResponse.json({ error: USER_ERRORS.sessionNotFound }, { status: 404 });
  }
  const { sessionId } = await context.params;
  const body = (await request.json()) as {
    answers?: ClarificationAnswer[];
    fileIds?: string[];
  };
  try {
    const session = await continueIdentification(
      ownerKey || '',
      sessionId,
      body.answers || [],
      body.fileIds || [],
      clerk.userId
    );
    return NextResponse.json({ session });
  } catch (error) {
    logServerError('clarify', error);
    const message = error instanceof Error ? error.message : '';
    if (/not found|access denied/i.test(message)) {
      return NextResponse.json({ error: USER_ERRORS.sessionNotFound }, { status: 404 });
    }
    return NextResponse.json({ error: USER_ERRORS.clarificationFailed }, { status: 400 });
  }
}

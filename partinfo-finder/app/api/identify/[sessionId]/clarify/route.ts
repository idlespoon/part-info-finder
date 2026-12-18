import { NextResponse } from 'next/server';
import { readOwnerKey } from '@/lib/auth/owner';
import { readClerkUser } from '@/lib/auth/session';
import { continueIdentification } from '@/lib/identify/pipeline';
import type { ClarificationAnswer } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(
  request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const ownerKey = await readOwnerKey();
  const clerk = await readClerkUser();
  if (!ownerKey && !clerk.userId) {
    return NextResponse.json({ error: 'Identification session not found.' }, { status: 404 });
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
    const message = error instanceof Error ? error.message : 'Clarification failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

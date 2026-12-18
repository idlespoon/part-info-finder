import { NextResponse } from 'next/server';
import { createOwnerKey, OWNER_COOKIE, readOwnerKey } from '@/lib/auth/owner';
import { readClerkUser } from '@/lib/auth/session';
import { upsertAppUser } from '@/lib/store/persist';
import { runIdentification } from '@/lib/identify/pipeline';
import { PaidAiNotAuthorizedError } from '@/lib/ai/provider';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const ownerKey = (await readOwnerKey()) || createOwnerKey();
  try {
    const body = (await request.json()) as {
      text?: string;
      partNumber?: string;
      equipment?: string;
      characteristics?: string;
      dimensions?: string;
      fileIds?: string[];
    };
    const hasInput = Boolean(
      body.text?.trim() ||
        body.partNumber?.trim() ||
        body.equipment?.trim() ||
        body.characteristics?.trim() ||
        body.dimensions?.trim() ||
        (body.fileIds && body.fileIds.length)
    );
    if (!hasInput) {
      return NextResponse.json({ error: 'Provide a photo, description, part number, or document.' }, { status: 400 });
    }
    const clerk = await readClerkUser();
    if (clerk.userId) {
      await upsertAppUser({ clerkUserId: clerk.userId, email: clerk.email });
    }
    const session = await runIdentification(ownerKey, body, clerk.userId);
    const response = NextResponse.json({ session });
    response.cookies.set(OWNER_COOKIE, ownerKey, { httpOnly: true, sameSite: 'lax', path: '/' });
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Identification failed.';
    const status = error instanceof PaidAiNotAuthorizedError ? 403 : message.includes('limit') ? 429 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

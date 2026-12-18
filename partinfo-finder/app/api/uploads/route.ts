import { NextResponse } from 'next/server';
import { UPLOAD_LIMITS } from '@/lib/config';
import { validateUpload } from '@/lib/files/validate';
import { createOwnerKey, OWNER_COOKIE, readOwnerKey } from '@/lib/auth/owner';
import { readClerkUser } from '@/lib/auth/session';
import { saveUploadedFile } from '@/lib/store/persist';
import type { FileKind } from '@/lib/types';
import { logServerError, USER_ERRORS } from '@/lib/errors/user-facing';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const ownerKey = (await readOwnerKey()) || createOwnerKey();
  const clerk = await readClerkUser();
  const form = await request.formData();
  const kind = (form.get('kind') === 'document' ? 'document' : 'image') as FileKind;
  const sessionId = String(form.get('sessionId') || 'unassigned');
  const files = form.getAll('files').filter((item): item is File => item instanceof File);

  if (!files.length) {
    return NextResponse.json({ error: 'No files uploaded.' }, { status: 400 });
  }
  if (files.length > UPLOAD_LIMITS.maxFilesPerSession) {
    return NextResponse.json({ error: 'Too many files in one request.' }, { status: 400 });
  }

  const stored = [];
  try {
    for (const file of files) {
      const bytes = Buffer.from(await file.arrayBuffer());
      const validation = validateUpload({
        originalName: file.name,
        declaredMime: file.type || 'application/octet-stream',
        bytes,
        kind,
      });
      if (!validation.ok || !validation.mimeType) {
        return NextResponse.json({ error: validation.error || 'Invalid file.' }, { status: 400 });
      }
      stored.push(
        await saveUploadedFile({
          sessionId,
          ownerKey,
          originalName: file.name,
          mimeType: validation.mimeType,
          kind,
          bytes,
          clerkUserId: clerk.userId,
        })
      );
    }
  } catch (error) {
    logServerError('uploads', error);
    return NextResponse.json({ error: USER_ERRORS.uploadFailed }, { status: 500 });
  }

  const response = NextResponse.json({
    files: stored.map((file) => ({
      id: file.id,
      originalName: file.originalName,
      mimeType: file.mimeType,
      kind: file.kind,
      sizeBytes: file.sizeBytes,
    })),
  });
  response.cookies.set(OWNER_COOKIE, ownerKey, { httpOnly: true, sameSite: 'lax', path: '/' });
  return response;
}

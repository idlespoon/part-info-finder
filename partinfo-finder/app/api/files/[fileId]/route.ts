import { NextResponse } from 'next/server';
import { readOwnerKey } from '@/lib/auth/owner';
import { readClerkUser } from '@/lib/auth/session';
import { canAccessFile, getStoredFile, readStoredFileBytes } from '@/lib/store/persist';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ fileId: string }> }
) {
  const ownerKey = await readOwnerKey();
  const clerk = await readClerkUser();
  const { fileId } = await context.params;
  const file = await getStoredFile(fileId);

  if (!file) {
    return NextResponse.json({ error: 'File not found.' }, { status: 404 });
  }
  if (!canAccessFile(file, ownerKey, clerk.userId)) {
    return NextResponse.json({ error: 'Unauthorized file access.' }, { status: 403 });
  }

  const bytes = new Uint8Array(await readStoredFileBytes(file));
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      'Content-Type': file.mimeType,
      'Content-Disposition': `inline; filename="${file.originalName.replace(/"/g, '')}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

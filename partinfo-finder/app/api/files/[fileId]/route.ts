import { NextResponse } from 'next/server';
import { readOwnerKey } from '@/lib/auth/owner';
import { canAccessFile, getStoredFile, readStoredFileBytes } from '@/lib/store/local-store';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ fileId: string }> }
) {
  const ownerKey = await readOwnerKey();
  const { fileId } = await context.params;
  const file = getStoredFile(fileId);

  if (!file) {
    return NextResponse.json({ error: 'File not found.' }, { status: 404 });
  }
  if (!ownerKey || !canAccessFile(file, ownerKey)) {
    return NextResponse.json({ error: 'Unauthorized file access.' }, { status: 403 });
  }

  const bytes = new Uint8Array(readStoredFileBytes(file));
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

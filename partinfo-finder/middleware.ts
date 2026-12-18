import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { clerkMiddleware } from '@clerk/nextjs/server';

const OWNER_COOKIE = 'partintel_sid';

function ensureOwnerCookie(request: NextRequest): {
  headers: Headers;
  ownerKey: string | null;
} {
  const existing = request.cookies.get(OWNER_COOKIE)?.value;
  if (existing) {
    return { headers: request.headers, ownerKey: null };
  }

  const ownerKey = crypto.randomUUID();
  const headers = new Headers(request.headers);
  const cookie = request.headers.get('cookie');
  headers.set('cookie', cookie ? `${cookie}; ${OWNER_COOKIE}=${ownerKey}` : `${OWNER_COOKIE}=${ownerKey}`);
  return { headers, ownerKey };
}

function withOwnerCookie(request: NextRequest): NextResponse {
  const ensured = ensureOwnerCookie(request);
  const response = NextResponse.next({
    request: { headers: ensured.headers },
  });
  if (ensured.ownerKey) {
    response.cookies.set(OWNER_COOKIE, ensured.ownerKey, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });
  }
  return response;
}

const clerkEnabled = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY
);

export default clerkEnabled
  ? clerkMiddleware(async (_auth, request) => withOwnerCookie(request))
  : function middleware(request: NextRequest) {
      return withOwnerCookie(request);
    };

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};

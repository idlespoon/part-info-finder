import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { clerkMiddleware } from '@clerk/nextjs/server';

const OWNER_COOKIE = 'partintel_sid';

function withOwnerCookie(request: NextRequest, response: NextResponse): NextResponse {
  if (!request.cookies.get(OWNER_COOKIE)?.value) {
    response.cookies.set(OWNER_COOKIE, crypto.randomUUID(), {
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
  ? clerkMiddleware(async (_auth, request) => withOwnerCookie(request, NextResponse.next()))
  : function middleware(request: NextRequest) {
      return withOwnerCookie(request, NextResponse.next());
    };

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

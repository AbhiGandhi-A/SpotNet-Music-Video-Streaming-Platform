import { NextResponse } from 'next/server';
import { SESSION_COOKIE } from './lib/session-config';

export function proxy(request) {
  if (!request.cookies.get(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/edit-profile/:path*', '/api/profile', '/api/avatar'],
};

import { NextResponse } from 'next/server';
import { getSession } from '../../../../lib/auth';
import { SESSION_COOKIE } from '../../../../lib/session-config';
import { setSessionActive } from '../../../../lib/users';

export async function GET(request) {
  const session = await getSession();
  if (session) await setSessionActive(session.username, false);

  const response = NextResponse.redirect(new URL('/login', request.url));
  response.cookies.delete(SESSION_COOKIE);
  return response;
}

import { NextResponse } from 'next/server';
import { encodeSession, hashPassword, isHashedPassword, sessionCookieOptions, verifyPassword } from '../../../../lib/auth';
import { SESSION_COOKIE } from '../../../../lib/session-config';
import { findUserByUsername, setSessionActive, storePasswordHash } from '../../../../lib/users';

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!username || !password) {
      return NextResponse.json({ error: 'Username and password are required.' }, { status: 400 });
    }

    const user = await findUserByUsername(username);
    if (!user || !(await verifyPassword(password, user.password))) {
      return NextResponse.json({ error: 'Invalid username or password' }, { status: 401 });
    }

    if (!isHashedPassword(user.password)) {
      await storePasswordHash(user.id, await hashPassword(password));
    }
    await setSessionActive(user.username, true);

    const response = NextResponse.json({ redirectTo: '/dashboard' });
    response.cookies.set(
      SESSION_COOKIE,
      encodeSession({ user_id: user.id, username: user.username, is_admin: Boolean(user.is_admin) }),
      sessionCookieOptions
    );
    return response;
  } catch (error) {
    console.error('Login failed:', error);
    return NextResponse.json({ error: 'Login is temporarily unavailable.' }, { status: 503 });
  }
}

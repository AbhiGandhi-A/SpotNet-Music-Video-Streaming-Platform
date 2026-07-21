import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { SessionData } from './types';

const SESSION_SECRET = process.env.SESSION_SECRET || 'your-secret-key-change-in-production';

export async function getSession(): Promise<{ user?: SessionData } & any> {
  const cookieStore = await cookies();
  const session = await getIronSession<{ user?: SessionData }>(cookieStore, {
    password: SESSION_SECRET,
    cookieName: 'spotnet_session',
    cookieOptions: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    },
  });

  return session;
}

export async function setSessionUser(user: SessionData): Promise<void> {
  const session = await getSession();
  session.user = user;
  await session.save();
}

export async function clearSession(): Promise<void> {
  const session = await getSession();
  session.destroy();
}

export async function isAuthenticated(): Promise<boolean> {
  const session = await getSession();
  return !!session.user;
}

export async function requireAuth(): Promise<SessionData | null> {
  const session = await getSession();
  return session.user || null;
}

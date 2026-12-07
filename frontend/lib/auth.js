import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { SESSION_COOKIE } from './session-config';

const scrypt = promisify(scryptCallback);
const HASH_PREFIX = 'scrypt$';

function sessionSecret() {
  const secret = process.env.SECRET_KEY;
  if (!secret) throw new Error('SECRET_KEY is not set');
  return secret;
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
}

function sign(body) {
  return createHmac('sha256', sessionSecret()).update(body).digest('base64url');
}

export function isHashedPassword(stored) {
  return typeof stored === 'string' && stored.startsWith(HASH_PREFIX);
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `${HASH_PREFIX}${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false;
  if (!isHashedPassword(stored)) return safeEqual(password, stored);

  const [saltBase64, keyBase64] = stored.slice(HASH_PREFIX.length).split('$');
  if (!saltBase64 || !keyBase64) return false;
  const expected = Buffer.from(keyBase64, 'base64');
  const actual = await scrypt(password, Buffer.from(saltBase64, 'base64'), expected.length);
  return timingSafeEqual(actual, expected);
}

export function encodeSession(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body)}`;
}

export function decodeSession(token) {
  if (typeof token !== 'string') return null;
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;

  try {
    if (!safeEqual(signature, sign(body))) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (typeof payload.user_id !== 'number' || typeof payload.username !== 'string') return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getSession() {
  const store = await cookies();
  return decodeSession(store.get(SESSION_COOKIE)?.value);
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

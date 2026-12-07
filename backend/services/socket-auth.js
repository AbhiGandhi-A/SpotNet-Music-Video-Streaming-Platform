'use strict';

const { createHmac, timingSafeEqual } = require('node:crypto');

function decodeServiceToken(token, secret = process.env.SECRET_KEY, now = Date.now()) {
  if (typeof token !== 'string' || typeof secret !== 'string' || !secret) return null;
  const [body, signature, extra] = token.split('.');
  if (!body || !signature || extra) return null;
  const expected = createHmac('sha256', secret).update(body).digest();
  let supplied;
  try { supplied = Buffer.from(signature, 'base64url'); } catch { return null; }
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!Number.isSafeInteger(payload.appUserId) || payload.appUserId <= 0) return null;
    if (!Number.isSafeInteger(payload.expiresAt) || payload.expiresAt <= Math.floor(now / 1000)) return null;
    return { appUserId: payload.appUserId };
  } catch {
    return null;
  }
}

module.exports = { decodeServiceToken };

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { decodeServiceToken } = require('../services/socket-auth');

function tokenFor(payload, secret = 'test-secret') {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${signature}`;
}

test('accepts signed, unexpired realtime principals only', () => {
  const token = tokenFor({ appUserId: 12, expiresAt: 200 });
  assert.deepEqual(decodeServiceToken(token, 'test-secret', 100_000), { appUserId: 12 });
  assert.equal(decodeServiceToken(token, 'wrong-secret', 100_000), null);
  assert.equal(decodeServiceToken(token, 'test-secret', 200_000), null);
  assert.equal(decodeServiceToken(`${token}.extra`, 'test-secret', 100_000), null);
});

test('rejects malformed, expired and invalid principals', () => {
  assert.equal(decodeServiceToken('not-a-token', 'test-secret'), null);
  assert.equal(decodeServiceToken(tokenFor({ appUserId: 0, expiresAt: 9999999999 }), 'test-secret'), null);
  assert.equal(decodeServiceToken(tokenFor({ appUserId: 1 }), 'test-secret'), null);
  assert.equal(decodeServiceToken(tokenFor({ appUserId: 1, expiresAt: 9999999999 }), ''), null);
});

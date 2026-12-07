'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createMongoConnection } = require('../services/mongodb');

test('requires explicit MongoDB configuration', () => {
  assert.throws(() => createMongoConnection({ uri: '' }), /MONGODB_URI is required/);
});

test('shares the connection, uses the existing database name, and closes sessions', async () => {
  const calls = [];
  const session = {
    async withTransaction(operation) { calls.push('transaction'); return operation(); },
    async endSession() { calls.push('endSession'); },
  };
  class Client {
    constructor(uri) { calls.push(['construct', uri]); }
    async connect() { calls.push('connect'); }
    db(name) { calls.push(['db', name]); return { name }; }
    startSession() { calls.push('startSession'); return session; }
    async close() { calls.push('close'); }
  }
  const connection = createMongoConnection({ uri: 'mongodb://example.invalid', Client });
  const [first, second] = await Promise.all([connection.getDatabase(), connection.getDatabase()]);
  assert.equal(first.name, 'spotnet');
  assert.equal(second.name, 'spotnet');
  assert.equal(await connection.withTransaction(async (active) => { assert.equal(active, session); return 'done'; }), 'done');
  assert.equal(calls.filter((call) => call === 'connect').length, 1);
  assert.ok(calls.includes('endSession'));
  await connection.close();
  assert.ok(calls.includes('close'));
});

test('reports authentication failures without exposing credentials', async () => {
  class Client {
    async connect() { throw Object.assign(new Error('private connection details'), { code: 8000 }); }
    async close() {}
  }
  const connection = createMongoConnection({ uri: 'mongodb://example.invalid', Client });
  await assert.rejects(connection.getDatabase(), { message: 'MongoDB authentication failed; check MONGODB_URI credentials' });
});

test('cleans up failed connections without exposing connection details', async () => {
  let closed = false;
  class Client {
    async connect() { throw new Error('private connection details'); }
    async close() { closed = true; }
  }
  const connection = createMongoConnection({ uri: 'mongodb://example.invalid', Client });
  await assert.rejects(connection.getDatabase(), { message: 'MongoDB connection failed' });
  assert.equal(closed, true);
});

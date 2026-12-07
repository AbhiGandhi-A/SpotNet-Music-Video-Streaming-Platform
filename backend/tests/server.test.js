'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const serverlessServer = require('../server');
const { createServer } = serverlessServer;

test('default export is an HTTP server for serverless deployment', () => {
  assert.equal(typeof serverlessServer.listen, 'function');
  assert.equal(typeof serverlessServer.createServer, 'function');
});

async function withServer(getDatabase, run, options = {}) {
  const server = createServer({ getDatabase, ...options });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try { await run(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise((resolve) => server.close(resolve)); }
}

test('health and unsupported routes do not require a database', async () => {
  await withServer(() => { throw new Error('must not connect'); }, async (url) => {
    assert.equal((await fetch(`${url}/health`)).status, 200);
    assert.equal((await fetch(`${url}/unknown`)).status, 404);
    assert.equal((await fetch(`${url}/api/movies`, { method: 'POST' })).status, 405);
    assert.equal((await fetch(`${url}/api/movies?language=a&language=b`)).status, 400);
  });
});

test('root redirects to the configured frontend', async () => {
  const previousOrigin = process.env.FRONTEND_ORIGIN;
  process.env.FRONTEND_ORIGIN = 'spotnet.example';
  try {
    await withServer(() => { throw new Error('must not connect'); }, async (url) => {
      const response = await fetch(url, { redirect: 'manual' });
      assert.equal(response.status, 302);
      assert.equal(response.headers.get('location'), 'https://spotnet.example');
    });
  } finally {
    if (previousOrigin === undefined) delete process.env.FRONTEND_ORIGIN;
    else process.env.FRONTEND_ORIGIN = previousOrigin;
  }
});

test('Socket.IO allows configured frontend hostnames without a scheme', async () => {
  const previousOrigin = process.env.FRONTEND_ORIGIN;
  process.env.FRONTEND_ORIGIN = 'spotnet.example';
  try {
    await withServer(
      async () => ({ collection() {} }),
      async (url) => {
        const response = await fetch(`${url}/socket.io/?EIO=4&transport=polling`, {
          headers: { Origin: 'https://spotnet.example' },
        });
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('access-control-allow-origin'), 'https://spotnet.example');
      },
      { db: { collection() {} }, resolvePrincipal: async () => null }
    );
  } finally {
    if (previousOrigin === undefined) delete process.env.FRONTEND_ORIGIN;
    else process.env.FRONTEND_ORIGIN = previousOrigin;
  }
});

test('database errors are not exposed to callers', async () => {
  await withServer(() => { throw new Error('secret credentials'); }, async (url) => {
    const response = await fetch(`${url}/api/movies`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'Catalog is temporarily unavailable' });
  });
});

test('song listings do not expose raw media locations', async () => {
  const db = { collection(name) { return { find() { return { toArray: async () => name === 'songs' ? [{ id: 1, title: 'Song', file_path: '/private/audio', category: 'normal' }] : [] }; } }; } };
  await withServer(async () => db, async (url) => {
    const response = await fetch(`${url}/api/songs`);
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.songs[0].title, 'Song');
    assert.equal(result.songs[0].file_path, undefined);
  });
});

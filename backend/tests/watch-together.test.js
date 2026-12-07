'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { Server } = require('socket.io');
const { io: createClient } = require('socket.io-client');
const { registerWatchTogether } = require('../services/watch-together');

async function setup(t) {
  const records = {
    users: [{ id: 1 }, { id: 2 }, { id: 3 }],
    movie_sessions: [{ id: 100, room_id: 10, movie_id: 5 }],
    movie_participants: [{ id: 1, user_id: 1, session_id: 100 }, { id: 2, user_id: 2, session_id: 100 }],
    movies: [{ id: 5, video_url: '/media/movie-5.mp4' }],
  };
  const db = { collection: (name) => ({
    async findOne(query) { return records[name].find((record) => Object.entries(query).every(([key, value]) => record[key] === value)) || null; },
  }) };
  const server = createServer();
  const io = new Server(server);
  registerWatchTogether(io, {
    db,
    resolvePrincipal: async (socket) => {
      const users = { testUserOne: 1, testUserTwo: 2, testOutsider: 3 };
      const appUserId = users[socket.handshake.auth.token];
      return appUserId ? { appUserId } : null;
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const clients = [];
  t.after(async () => {
    clients.forEach((client) => client.disconnect());
    await new Promise((resolve) => io.close(resolve));
  });
  async function connect(token) {
    const client = createClient(`http://127.0.0.1:${server.address().port}`, { auth: { token }, reconnection: false, forceNew: true });
    clients.push(client);
    await new Promise((resolve, reject) => { client.once('connect', resolve); client.once('connect_error', reject); });
    return client;
  }
  return { connect, records };
}

function nextEvent(socket, event) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 2000);
    socket.once(event, (payload) => { clearTimeout(timer); resolve(payload); });
  });
}

async function acknowledge(socket, event, payload) {
  return socket.timeout(2000).emitWithAck(event, payload);
}

test('authorized participants synchronize playback over Socket.IO', async (t) => {
  const { connect } = await setup(t);
  const sender = await connect('testUserOne');
  const receiver = await connect('testUserTwo');
  assert.deepEqual(await acknowledge(sender, 'join_room', { room_id: 10, user_id: 999 }), { ok: true, room_id: 10, session_id: 100 });
  assert.deepEqual(await acknowledge(receiver, 'join_room', { room_id: '10' }), { ok: true, room_id: 10, session_id: 100 });
  const update = nextEvent(receiver, 'playback_update');
  assert.deepEqual(await acknowledge(sender, 'sync_playback', { room: 10, session_id: 100, time: 12.5, playing: true, injected: 'ignored' }), { ok: true });
  assert.deepEqual(await update, { session_id: 100, time: 12.5, playing: true });
  const started = nextEvent(receiver, 'movie_started');
  assert.deepEqual(await acknowledge(sender, 'start_movie', { session_id: 100, movie_id: 5 }), { ok: true });
  assert.deepEqual(await started, { movie_url: '/media/movie-5.mp4' });
});

test('rejects unauthenticated sockets and unauthorized room access', async (t) => {
  const { connect } = await setup(t);
  await assert.rejects(connect('unknown'), /Unauthorized/);
  const outsider = await connect('testOutsider');
  assert.deepEqual(await acknowledge(outsider, 'join_room', { room_id: 10, user_id: 1 }), { ok: false, code: 'NOT_FOUND' });
  assert.deepEqual(await acknowledge(outsider, 'sync_playback', { room: 10, session_id: 100, time: 1, playing: true }), { ok: false, code: 'NOT_FOUND' });
});

test('rechecks membership on every event and before delivery', async (t) => {
  const { connect, records } = await setup(t);
  const sender = await connect('testUserOne');
  const receiver = await connect('testUserTwo');
  await acknowledge(sender, 'join_room', { room_id: 10 });
  await acknowledge(receiver, 'join_room', { room_id: 10 });
  records.movie_participants.splice(1, 1);
  let received = false;
  receiver.on('playback_update', () => { received = true; });
  assert.deepEqual(await acknowledge(sender, 'sync_playback', { room: 10, session_id: 100, time: 4, playing: false }), { ok: true });
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(received, false);
  assert.deepEqual(await acknowledge(receiver, 'sync_playback', { room: 10, session_id: 100, time: 4, playing: false }), { ok: false, code: 'NOT_FOUND' });
});

test('rejects invalid playback and cross-session commands', async (t) => {
  const { connect } = await setup(t);
  const client = await connect('testUserOne');
  assert.deepEqual(await acknowledge(client, 'sync_playback', { room: 10, session_id: 100, time: 1, playing: true }), { ok: false, code: 'NOT_JOINED' });
  await acknowledge(client, 'join_room', { room_id: 10 });
  assert.deepEqual(await acknowledge(client, 'sync_playback', { room: 10, session_id: 100, time: -1, playing: true }), { ok: false, code: 'INVALID_INPUT' });
  assert.deepEqual(await acknowledge(client, 'sync_playback', { room: 10, session_id: 100, time: 1, playing: 'true' }), { ok: false, code: 'INVALID_INPUT' });
  assert.deepEqual(await acknowledge(client, 'sync_playback', { room: 11, session_id: 100, time: 1, playing: true }), { ok: false, code: 'NOT_FOUND' });
  assert.deepEqual(await acknowledge(client, 'start_movie', { session_id: 100, movie_id: 6 }), { ok: false, code: 'NOT_FOUND' });
});

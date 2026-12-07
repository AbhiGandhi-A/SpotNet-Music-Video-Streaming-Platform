'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { Server } = require('socket.io');
const { io: createClient } = require('socket.io-client');
const { registerWatchTogether } = require('../services/watch-together');

async function setup(t) {
  const records = {
    users: [{ id: 1, name: 'Admin', role: 'admin', is_admin: true }, { id: 2, name: 'User', role: 'user' }, { id: 3, name: 'Outsider', role: 'user' }],
    movie_sessions: [{ id: 100, room_id: 10, movie_id: 5, sender_id: 1, receiver_id: 2, status: 'active' }],
    movie_participants: [{ id: 1, user_id: 1, session_id: 100 }, { id: 2, user_id: 2, session_id: 100 }],
    movies: [{ id: 5, title: 'Test film', file_path: 'movies/movie-5.mp4' }],
    user_subscriptions: [{ id: 1, user_id: 1, end_date: new Date(Date.now() + 86400000) }, { id: 2, user_id: 2, end_date: new Date(Date.now() + 86400000) }],
    platform_settings: [{ key: 'live_movie_id', value: 5 }],
    counters: [],
    messages: [],
    chat_rooms: [{ _id: 'chat_1_2', id: 20, room_name: 'chat_1_2', user_ids: [1, 2] }],
    friends: [{ id: 1, user_id: 1, friend_id: 2 }, { id: 2, user_id: 2, friend_id: 1 }],
  };
  function matches(record, query) {
    return Object.entries(query).every(([key, value]) => {
      if (key === '$or') return value.some((part) => matches(record, part));
      if (value && typeof value === 'object' && '$gte' in value) return record[key] >= value.$gte;
      if (value && typeof value === 'object' && '$ne' in value) return record[key] !== value.$ne;
      return record[key] === value;
    });
  }
  const db = { collection: (name) => ({
    async findOne(query) { return records[name].find((record) => matches(record, query)) || null; },
    async findOneAndUpdate(query, update, options = {}) {
      let record = records[name].find((item) => matches(item, query));
      if (!record && options.upsert) { record = { ...query }; records[name].push(record); }
      if (record && update.$inc) for (const [key, amount] of Object.entries(update.$inc)) record[key] = (record[key] || 0) + amount;
      if (record && update.$set) Object.assign(record, update.$set);
      return record;
    },
    async insertOne(record) { records[name].push(record); return { insertedId: record.id }; },
    async updateOne(query, update, options = {}) {
      let record = records[name].find((item) => matches(item, query));
      if (!record && options.upsert) { record = { ...query }; records[name].push(record); }
      if (record && update.$set) Object.assign(record, update.$set);
      return { matchedCount: record ? 1 : 0 };
    },
    async updateMany(query, update) {
      const found = records[name].filter((item) => matches(item, query));
      for (const record of found) if (update.$set) Object.assign(record, update.$set);
      return { modifiedCount: found.length };
    },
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
  assert.deepEqual(await started, { movie_url: '/api/movie/5/play' });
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

test('persists private room messages and delivers only to authorized participants', async (t) => {
  const { connect, records } = await setup(t);
  const sender = await connect('testUserOne');
  const receiver = await connect('testUserTwo');
  await acknowledge(sender, 'join_room', { room_id: 10 });
  await acknowledge(receiver, 'join_room', { room_id: 10 });
  const received = nextEvent(receiver, 'receive_message');
  assert.deepEqual(await acknowledge(sender, 'send_message', { session_id: 100, message: 'Hello from the room' }), { ok: true, id: 1 });
  assert.deepEqual(await received, {
    id: 1, session_id: 100, sender_id: 1, sender: 'Admin', message: 'Hello from the room', timestamp: records.messages[0].timestamp.toISOString(),
  });
  assert.equal(records.messages.length, 1);
});

test('direct private chat requires an accepted friendship and persists messages', async (t) => {
  const { connect, records } = await setup(t);
  const sender = await connect('testUserOne');
  const receiver = await connect('testUserTwo');
  assert.deepEqual(await acknowledge(sender, 'join_chat_room', { room_id: 20 }), { ok: true, room_id: 20 });
  assert.deepEqual(await acknowledge(receiver, 'join_chat_room', { room_id: 20 }), { ok: true, room_id: 20 });
  const received = nextEvent(receiver, 'chat_message');
  assert.deepEqual(await acknowledge(sender, 'send_chat_message', { room_id: 20, message: 'Private note' }), { ok: true, id: 1 });
  assert.deepEqual(await received, {
    id: 1, room_id: 20, sender_id: 1, sender: 'Admin', message: 'Private note', timestamp: records.messages[0].timestamp.toISOString(),
  });
  records.friends.splice(0, 2);
  assert.deepEqual(await acknowledge(sender, 'send_chat_message', { room_id: 20, message: 'Not allowed now' }), { ok: false, code: 'FORBIDDEN' });
});

test('live movie playback is subscriber-gated and administrator-controlled', async (t) => {
  const { connect } = await setup(t);
  const viewer = await connect('testUserTwo');
  const admin = await connect('testUserOne');
  const initialState = nextEvent(viewer, 'live_state');
  assert.deepEqual(await acknowledge(viewer, 'join_live_movie', {}), { ok: true, movie_id: 5, user_id: 2 });
  assert.equal((await initialState).movie_id, 5);
  const update = nextEvent(viewer, 'live_playback_update');
  const control = await acknowledge(admin, 'live_control', { action: 'play' });
  assert.equal(control.ok, true);
  assert.equal((await update).playing, true);
  assert.deepEqual(await acknowledge(viewer, 'live_control', { action: 'pause' }), { ok: false, code: 'FORBIDDEN' });
  const outsider = await connect('testOutsider');
  assert.deepEqual(await acknowledge(outsider, 'join_live_movie', {}), { ok: false, code: 'FORBIDDEN' });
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

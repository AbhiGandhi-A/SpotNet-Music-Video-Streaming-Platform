'use strict';

class WatchTogetherError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function positiveId(value) {
  if (typeof value !== 'string' && typeof value !== 'number') throw new WatchTogetherError('INVALID_INPUT');
  const text = String(value);
  if (!/^[1-9]\d*$/.test(text)) throw new WatchTogetherError('INVALID_INPUT');
  const number = Number(text);
  if (!Number.isSafeInteger(number)) throw new WatchTogetherError('INVALID_INPUT');
  return number;
}

function payloadObject(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new WatchTogetherError('INVALID_INPUT');
  return payload;
}

function watchRoom(sessionId) {
  return `watch-session:${sessionId}`;
}

function registerWatchTogether(io, { db, resolvePrincipal }) {
  if (!io || typeof io.use !== 'function' || !db || typeof db.collection !== 'function' || typeof resolvePrincipal !== 'function') {
    throw new TypeError('Socket.IO, a database and a verified-principal resolver are required');
  }

  async function principalFor(socket) {
    const principal = await resolvePrincipal(socket);
    if (!principal || !Number.isSafeInteger(principal.appUserId) || principal.appUserId <= 0) throw new WatchTogetherError('UNAUTHENTICATED');
    const user = await db.collection('users').findOne({ id: principal.appUserId }, { projection: { id: 1 } });
    if (!user) throw new WatchTogetherError('UNAUTHENTICATED');
    return user.id;
  }

  async function sessionFor(socket, query) {
    const userId = await principalFor(socket);
    const session = await db.collection('movie_sessions').findOne(query, { projection: { _id: 0, id: 1, movie_id: 1, room_id: 1 } });
    if (!session) throw new WatchTogetherError('NOT_FOUND');
    const participant = await db.collection('movie_participants').findOne({ user_id: userId, session_id: session.id }, { projection: { id: 1 } });
    if (!participant) throw new WatchTogetherError('NOT_FOUND');
    return { session, userId };
  }

  async function deliver(session, eventName, payload) {
    const room = watchRoom(session.id);
    const sockets = await io.in(room).fetchSockets();
    const checks = await Promise.all(sockets.map(async (socket) => {
      try {
        await sessionFor(socket, { id: session.id, room_id: session.room_id });
        return { socket, allowed: true };
      } catch (error) {
        if (error instanceof WatchTogetherError) return { socket, allowed: false };
        throw error;
      }
    }));
    for (const { socket, allowed } of checks) {
      if (allowed) socket.emit(eventName, payload);
      else await socket.leave(room);
    }
  }

  function bind(socket, eventName, handler) {
    socket.on(eventName, async (payload, acknowledge) => {
      const reply = typeof acknowledge === 'function' ? acknowledge : () => {};
      try {
        const result = await handler(payloadObject(payload));
        reply({ ok: true, ...result });
      } catch (error) {
        reply({ ok: false, code: error instanceof WatchTogetherError ? error.code : 'UNAVAILABLE' });
      }
    });
  }

  io.use(async (socket, next) => {
    try {
      await principalFor(socket);
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    bind(socket, 'join_room', async (payload) => {
      const roomId = positiveId(payload.room_id);
      const { session, userId } = await sessionFor(socket, { room_id: roomId });
      await socket.join(watchRoom(session.id));
      await deliver(session, 'room_message', { message: `User ${userId} joined room ${roomId}` });
      return { room_id: roomId, session_id: session.id };
    });

    bind(socket, 'sync_playback', async (payload) => {
      const sessionId = positiveId(payload.session_id);
      const roomId = positiveId(payload.room);
      if (typeof payload.time !== 'number' || !Number.isFinite(payload.time) || payload.time < 0 || payload.time > 604800 || typeof payload.playing !== 'boolean') {
        throw new WatchTogetherError('INVALID_INPUT');
      }
      const { session } = await sessionFor(socket, { id: sessionId, room_id: roomId });
      if (!socket.rooms.has(watchRoom(session.id))) throw new WatchTogetherError('NOT_JOINED');
      await deliver(session, 'playback_update', { session_id: session.id, time: payload.time, playing: payload.playing });
      return {};
    });

    bind(socket, 'start_movie', async (payload) => {
      const sessionId = positiveId(payload.session_id);
      const movieId = positiveId(payload.movie_id);
      const { session } = await sessionFor(socket, { id: sessionId, movie_id: movieId });
      if (!socket.rooms.has(watchRoom(session.id))) throw new WatchTogetherError('NOT_JOINED');
      const movie = await db.collection('movies').findOne({ id: movieId }, { projection: { id: 1, video_url: 1 } });
      const url = movie?.video_url;
      if (typeof url !== 'string' || !url || url.includes('\\')) throw new WatchTogetherError('NOT_FOUND');
      if (!url.startsWith('/') || url.startsWith('//')) {
        let parsed;
        try { parsed = new URL(url); } catch { throw new WatchTogetherError('NOT_FOUND'); }
        if (!['http:', 'https:'].includes(parsed.protocol)) throw new WatchTogetherError('NOT_FOUND');
      }
      await deliver(session, 'movie_started', { movie_url: url });
      return {};
    });
  });
}

module.exports = { registerWatchTogether };

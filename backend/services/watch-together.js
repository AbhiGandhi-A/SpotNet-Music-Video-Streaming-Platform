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

function privateChatRoom(roomId) {
  return `private-chat:${roomId}`;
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
      const session = await db.collection('movie_sessions').findOne(query, { projection: { _id: 0, id: 1, movie_id: 1, room_id: 1, sender_id: 1, status: 1 } });
    if (!session || session.status === 'closed') throw new WatchTogetherError('NOT_FOUND');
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

  async function subscribedUser(socket) {
    const userId = await principalFor(socket);
    const subscription = await db.collection('user_subscriptions').findOne(
      { user_id: userId, end_date: { $gte: new Date() } }, { projection: { id: 1 } },
    );
    if (!subscription) throw new WatchTogetherError('FORBIDDEN');
    return userId;
  }

  async function deliverLive(eventName, payload) {
    const sockets = await io.in('live-movie').fetchSockets();
    await Promise.all(sockets.map(async (socket) => {
      try {
        await subscribedUser(socket);
        socket.emit(eventName, payload);
      } catch {
        await socket.leave('live-movie');
      }
    }));
  }

  async function chatRoomFor(socket, roomId) {
    const userId = await principalFor(socket);
    const chat = await db.collection('chat_rooms').findOne({ id: roomId }, { projection: { id: 1, room_name: 1, user_ids: 1 } });
    const expectedRoomName = typeof chat?.room_name === 'string' ? chat.room_name : '';
    const isListedMember = Array.isArray(chat?.user_ids) && chat.user_ids.length === 2 && chat.user_ids.includes(userId);
    const isLegacyMember = expectedRoomName.split('_').includes(String(userId));
    if (!chat || (!isListedMember && !isLegacyMember)) throw new WatchTogetherError('NOT_FOUND');
    const friendId = isListedMember ? chat.user_ids.find((id) => id !== userId) : expectedRoomName.slice('chat_'.length).split('_').map(Number).find((id) => id !== userId);
    const friend = await db.collection('friends').findOne({ user_id: userId, friend_id: friendId }, { projection: { id: 1 } });
    if (!friend) throw new WatchTogetherError('FORBIDDEN');
    return { chat, userId, friendId };
  }

  async function deliverPrivateChat(roomId, eventName, payload) {
    const room = privateChatRoom(roomId);
    const sockets = await io.in(room).fetchSockets();
    await Promise.all(sockets.map(async (socket) => {
      try {
        await chatRoomFor(socket, roomId);
        socket.emit(eventName, payload);
      } catch {
        await socket.leave(room);
      }
    }));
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
      const movie = await db.collection('movies').findOne({ id: movieId }, { projection: { id: 1, file_path: 1 } });
      if (typeof movie?.file_path !== 'string' || !movie.file_path.trim()) throw new WatchTogetherError('NOT_FOUND');
      await deliver(session, 'movie_started', { movie_url: `/api/movie/${movieId}/play` });
      return {};
    });

    bind(socket, 'send_message', async (payload) => {
      const sessionId = positiveId(payload.session_id);
      if (typeof payload.message !== 'string' || !payload.message.trim() || payload.message.trim().length > 2000) {
        throw new WatchTogetherError('INVALID_INPUT');
      }
      const { session, userId } = await sessionFor(socket, { id: sessionId });
      if (!socket.rooms.has(watchRoom(session.id))) throw new WatchTogetherError('NOT_JOINED');
      const user = await db.collection('users').findOne({ id: userId }, { projection: { username: 1, name: 1 } });
      const counter = await db.collection('counters').findOneAndUpdate(
        { _id: 'messages' }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' },
      );
      const message = {
        id: Number(counter?.seq),
        session_id: session.id,
        room_id: session.room_id,
        sender_id: userId,
        message: payload.message.trim(),
        timestamp: new Date(),
      };
      if (!Number.isSafeInteger(message.id) || message.id <= 0) throw new Error('Could not allocate message ID');
      await db.collection('messages').insertOne(message);
      await deliver(session, 'receive_message', {
        id: message.id,
        session_id: session.id,
        sender_id: userId,
        sender: user?.name || user?.username || 'SpotNet user',
        message: message.message,
        timestamp: message.timestamp.toISOString(),
      });
      return { id: message.id };
    });

    bind(socket, 'leave_room', async (payload) => {
      const sessionId = positiveId(payload.session_id);
      const { session } = await sessionFor(socket, { id: sessionId });
      if (!socket.rooms.has(watchRoom(session.id))) throw new WatchTogetherError('NOT_JOINED');
      await socket.leave(watchRoom(session.id));
      await deliver(session, 'room_message', { message: 'A participant left the room.' });
      return {};
    });

    bind(socket, 'close_room', async (payload) => {
      const sessionId = positiveId(payload.session_id);
      const { session, userId } = await sessionFor(socket, { id: sessionId });
      if (session.sender_id !== userId) throw new WatchTogetherError('FORBIDDEN');
      await deliver(session, 'room_closed', { session_id: session.id });
      await db.collection('movie_sessions').updateOne({ id: session.id, sender_id: userId }, { $set: { status: 'closed', closed_at: new Date() } });
      const sockets = await io.in(watchRoom(session.id)).fetchSockets();
      await Promise.all(sockets.map((participant) => participant.leave(watchRoom(session.id))));
      return {};
    });

    bind(socket, 'join_chat_room', async (payload) => {
      const roomId = positiveId(payload.room_id);
      const { chat } = await chatRoomFor(socket, roomId);
      await socket.join(privateChatRoom(chat.id));
      return { room_id: chat.id };
    });

    bind(socket, 'leave_chat_room', async (payload) => {
      const roomId = positiveId(payload.room_id);
      const { chat } = await chatRoomFor(socket, roomId);
      if (!socket.rooms.has(privateChatRoom(chat.id))) throw new WatchTogetherError('NOT_JOINED');
      await socket.leave(privateChatRoom(chat.id));
      return {};
    });

    bind(socket, 'send_chat_message', async (payload) => {
      const roomId = positiveId(payload.room_id);
      if (typeof payload.message !== 'string' || !payload.message.trim() || payload.message.trim().length > 2000) throw new WatchTogetherError('INVALID_INPUT');
      const { chat, userId } = await chatRoomFor(socket, roomId);
      if (!socket.rooms.has(privateChatRoom(chat.id))) throw new WatchTogetherError('NOT_JOINED');
      const user = await db.collection('users').findOne({ id: userId }, { projection: { name: 1, username: 1 } });
      const counter = await db.collection('counters').findOneAndUpdate(
        { _id: 'messages' }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' },
      );
      const saved = { id: Number(counter?.seq), room_id: chat.id, room_type: 'chat', sender_id: userId, message: payload.message.trim(), timestamp: new Date() };
      if (!Number.isSafeInteger(saved.id) || saved.id <= 0) throw new Error('Could not allocate message ID');
      await db.collection('messages').insertOne(saved);
      await deliverPrivateChat(chat.id, 'chat_message', {
        id: saved.id, room_id: chat.id, sender_id: userId, sender: user?.name || user?.username || 'SpotNet user',
        message: saved.message, timestamp: saved.timestamp.toISOString(),
      });
      return { id: saved.id };
    });

    bind(socket, 'join_live_movie', async () => {
      const userId = await subscribedUser(socket);
      const setting = await db.collection('platform_settings').findOne({ key: 'live_movie_id' }, { projection: { value: 1 } });
      const movieId = setting?.value;
      const movie = Number.isSafeInteger(movieId) ? await db.collection('movies').findOne({ id: movieId }, { projection: { id: 1, title: 1, file_path: 1 } }) : null;
      if (!movie || typeof movie.file_path !== 'string' || !movie.file_path.trim()) throw new WatchTogetherError('NOT_FOUND');
      await socket.join('live-movie');
      const stored = await db.collection('platform_settings').findOne({ key: 'live_playback_state' }, { projection: { value: 1 } });
      const playback = stored?.value?.movie_id === movie.id ? stored.value : { movie_id: movie.id, time: 0, playing: false, updated_at: new Date() };
      const elapsed = playback.playing ? Math.max(0, (Date.now() - new Date(playback.updated_at).getTime()) / 1000) : 0;
      const state = { movie_id: movie.id, title: movie.title, time: Math.min(604800, playback.time + elapsed), playing: Boolean(playback.playing), updated_at: new Date().toISOString() };
      socket.emit('live_state', state);
      return { movie_id: movie.id, user_id: userId };
    });

    bind(socket, 'leave_live_movie', async () => {
      await socket.leave('live-movie');
      return {};
    });

    bind(socket, 'live_control', async (payload) => {
      const userId = await principalFor(socket);
      const user = await db.collection('users').findOne({ id: userId }, { projection: { role: 1, is_admin: 1 } });
      if (!user || !(user.is_admin === true || user.role === 'admin')) throw new WatchTogetherError('FORBIDDEN');
      const action = payload.action;
      if (!['play', 'pause', 'seek', 'forward', 'backward'].includes(action)) throw new WatchTogetherError('INVALID_INPUT');
      const selected = await db.collection('platform_settings').findOne({ key: 'live_movie_id' }, { projection: { value: 1 } });
      const movieId = selected?.value;
      const movie = Number.isSafeInteger(movieId) ? await db.collection('movies').findOne({ id: movieId }, { projection: { id: 1, file_path: 1 } }) : null;
      if (!movie || typeof movie.file_path !== 'string' || !movie.file_path.trim()) throw new WatchTogetherError('NOT_FOUND');
      const stored = await db.collection('platform_settings').findOne({ key: 'live_playback_state' }, { projection: { value: 1 } });
      const previous = stored?.value?.movie_id === movieId ? stored.value : { time: 0, playing: false, updated_at: new Date() };
      let time = Math.max(0, Number(previous.time) || 0) + (previous.playing ? Math.max(0, (Date.now() - new Date(previous.updated_at).getTime()) / 1000) : 0);
      let playing = Boolean(previous.playing);
      if (action === 'play') playing = true;
      if (action === 'pause') playing = false;
      if (action === 'seek') {
        if (typeof payload.time !== 'number' || !Number.isFinite(payload.time) || payload.time < 0 || payload.time > 604800) throw new WatchTogetherError('INVALID_INPUT');
        time = payload.time;
      }
      if (action === 'forward') time = Math.min(604800, time + 10);
      if (action === 'backward') time = Math.max(0, time - 10);
      const now = new Date();
      const state = { movie_id: movieId, time, playing, updated_at: now };
      await db.collection('platform_settings').updateOne({ key: 'live_playback_state' }, { $set: { value: state, updated_by: userId } }, { upsert: true });
      const event = { movie_id: movieId, time, playing, updated_at: now.toISOString() };
      await deliverLive('live_playback_update', event);
      return event;
    });

    socket.on('disconnecting', async () => {
      const sessionIds = [...socket.rooms]
        .filter((room) => room.startsWith('watch-session:'))
        .map((room) => Number(room.slice('watch-session:'.length)))
        .filter(Number.isSafeInteger);
      if (sessionIds.length) {
        await Promise.resolve().then(() => db.collection('movie_sessions').updateMany(
          { id: { $in: sessionIds }, status: { $ne: 'closed' } }, { $set: { last_active_at: new Date() } },
        )).catch(() => {});
        for (const sessionId of sessionIds) {
          const cleanupTimer = setTimeout(async () => {
            try {
              const session = await db.collection('movie_sessions').findOne({ id: sessionId, status: { $ne: 'closed' } }, { projection: { id: 1, room_id: 1 } });
              if (!session) return;
              const remaining = await io.in(watchRoom(sessionId)).fetchSockets();
              if (remaining.length) return;
              const closedAt = new Date();
              await db.collection('movie_sessions').updateOne({ id: sessionId, status: { $ne: 'closed' } }, { $set: { status: 'closed', closed_at: closedAt } });
              await db.collection('movie_rooms').updateOne({ id: session.room_id }, { $set: { status: 'closed', closed_at: closedAt } });
            } catch {}
          }, 10 * 60 * 1000);
          cleanupTimer.unref?.();
        }
      }
    });
  });
}

module.exports = { registerWatchTogether };

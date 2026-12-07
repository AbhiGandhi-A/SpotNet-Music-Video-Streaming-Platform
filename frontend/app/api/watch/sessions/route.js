import { NextResponse } from 'next/server';
import { getSession } from '../../../../lib/auth';
import { getDb } from '../../../../lib/db';
import { nextSequence } from '../../../../lib/users';

const positiveId = (value) => { const id = Number(value); return Number.isSafeInteger(id) && id > 0 ? id : null; };

export async function GET() {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const db = await getDb();
    const sessions = await db.collection('movie_sessions').find({ $or: [{ sender_id: user.user_id }, { receiver_id: user.user_id }] }, { projection: { _id: 0, id: 1, movie_id: 1, room_id: 1, sender_id: 1, receiver_id: 1, status: 1, created_at: 1 } }).sort({ created_at: -1 }).limit(50).toArray();
    const movieIds = [...new Set(sessions.map((entry) => entry.movie_id))];
    const userIds = [...new Set(sessions.flatMap((entry) => [entry.sender_id, entry.receiver_id]))];
    const [movies, people] = await Promise.all([
      movieIds.length ? db.collection('movies').find({ id: { $in: movieIds } }, { projection: { _id: 0, id: 1, title: 1 } }).toArray() : [],
      userIds.length ? db.collection('users').find({ id: { $in: userIds } }, { projection: { _id: 0, id: 1, name: 1, username: 1 } }).toArray() : [],
    ]);
    const movieNames = new Map(movies.map((movie) => [movie.id, movie.title]));
    const names = new Map(people.map((person) => [person.id, person.name || person.username]));
    return NextResponse.json({ sessions: sessions.map((entry) => ({
      id: entry.id,
      room_id: entry.room_id,
      movie_id: entry.movie_id,
      movie_title: movieNames.get(entry.movie_id) || 'Unavailable movie',
      host_name: names.get(entry.sender_id) || 'SpotNet user',
      invited_name: names.get(entry.receiver_id) || 'SpotNet user',
      is_invited_user: entry.receiver_id === user.user_id,
      status: entry.status || (entry.receiver_id === user.user_id ? 'pending' : 'active'),
      created_at: entry.created_at || null,
    })) });
  } catch {
    return NextResponse.json({ error: 'Watch Together is temporarily unavailable.' }, { status: 503 });
  }
}

export async function POST(request) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const body = await request.json().catch(() => null);
    const movieId = positiveId(body?.movie_id);
    const receiverId = positiveId(body?.receiver_id);
    if (!movieId || !receiverId || receiverId === user.user_id) return NextResponse.json({ error: 'Choose a valid movie and friend.' }, { status: 400 });

    const db = await getDb();
    const [movie, friend, subscription] = await Promise.all([
      db.collection('movies').findOne({ id: movieId }, { projection: { id: 1, file_path: 1, video_url: 1 } }),
      db.collection('friends').findOne({ user_id: user.user_id, friend_id: receiverId }, { projection: { id: 1 } }),
      db.collection('user_subscriptions').findOne({ user_id: user.user_id, end_date: { $gte: new Date() } }, { projection: { id: 1 } }),
    ]);
    if (!movie) return NextResponse.json({ error: 'Movie not found.' }, { status: 404 });
    if (typeof movie.file_path !== 'string' || !movie.file_path.trim()) return NextResponse.json({ error: 'This movie has no media file available to stream.' }, { status: 409 });
    if (!friend) return NextResponse.json({ error: 'You can invite friends only.' }, { status: 403 });
    if (!subscription) return NextResponse.json({ error: 'An active subscription is required to host a watch session.' }, { status: 403 });
    const recipient = await db.collection('users').findOne({ id: receiverId }, { projection: { id: 1 } });
    if (!recipient) return NextResponse.json({ error: 'Friend not found.' }, { status: 404 });

    const sessionId = await nextSequence('movie_sessions');
    const roomId = await nextSequence('movie_rooms');
    const now = new Date();
    await db.collection('movie_rooms').insertOne({ id: roomId, movie_id: movieId, host_id: user.user_id, created_at: now, status: 'pending' });
    await db.collection('movie_sessions').insertOne({ id: sessionId, room_id: roomId, movie_id: movieId, sender_id: user.user_id, receiver_id: receiverId, status: 'pending', created_at: now, last_active_at: now });
    await db.collection('movie_participants').insertOne({ id: await nextSequence('movie_participants'), session_id: sessionId, user_id: user.user_id, role: 'host', joined_at: now });
    await db.collection('notifications').insertOne({ id: await nextSequence('notifications'), user_id: receiverId, message: 'You have been invited to watch a movie.', notification_type: 'movie_invitation', related_id: sessionId, created_at: now, read: false });
    return NextResponse.json({ session_id: sessionId, room_id: roomId, status: 'pending' }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Watch Together is temporarily unavailable.' }, { status: 503 });
  }
}

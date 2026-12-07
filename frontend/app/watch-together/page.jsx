import { createHmac } from 'node:crypto';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { WatchTogetherClient } from '../../components/watch-together-client';
import { getSession } from '../../lib/auth';
import { getDb } from '../../lib/db';

export const metadata = { title: 'Watch Together | SpotNet' };

function createRealtimeToken(userId) {
  const secret = process.env.SECRET_KEY;
  if (!secret) return null;
  const body = Buffer.from(JSON.stringify({ appUserId: userId, expiresAt: Math.floor(Date.now() / 1000) + 300 })).toString('base64url');
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

export default async function WatchTogetherPage() {
  const user = await getSession();
  if (!user) redirect('/login');
  let sessions = [];
  let friends = [];
  let movies = [];
  let unavailable = false;
  try {
    const db = await getDb();
    const [sessionRows, friendRows, movieRows] = await Promise.all([
      db.collection('movie_sessions').find({ $or: [{ sender_id: user.user_id }, { receiver_id: user.user_id }] }, { projection: { _id: 0, id: 1, room_id: 1, movie_id: 1, sender_id: 1, receiver_id: 1, status: 1 } }).sort({ created_at: -1 }).limit(50).toArray(),
      db.collection('friends').find({ user_id: user.user_id }, { projection: { _id: 0, friend_id: 1 } }).toArray(),
      db.collection('movies').find({ file_path: { $exists: true, $nin: ['', null] } }, { projection: { _id: 0, id: 1, title: 1 } }).sort({ title: 1 }).limit(100).toArray(),
    ]);
    const userIds = [...new Set([...sessionRows.flatMap((entry) => [entry.sender_id, entry.receiver_id]), ...friendRows.map((entry) => entry.friend_id)])];
    const movieIds = [...new Set(sessionRows.map((entry) => entry.movie_id))];
    const [people, sessionMovies] = await Promise.all([
      userIds.length ? db.collection('users').find({ id: { $in: userIds } }, { projection: { _id: 0, id: 1, name: 1, username: 1 } }).toArray() : [],
      movieIds.length ? db.collection('movies').find({ id: { $in: movieIds } }, { projection: { _id: 0, id: 1, title: 1 } }).toArray() : [],
    ]);
    const personNames = new Map(people.map((person) => [person.id, { name: person.name || person.username, username: person.username }]));
    const movieNames = new Map(sessionMovies.map((movie) => [movie.id, movie.title || 'Unavailable movie']));
    sessions = sessionRows.map((entry) => ({ id: entry.id, room_id: entry.room_id, movie_id: entry.movie_id, movie_title: movieNames.get(entry.movie_id) || 'Unavailable movie', host_name: personNames.get(entry.sender_id)?.name || 'SpotNet user', invited_name: personNames.get(entry.receiver_id)?.name || 'SpotNet user', is_invited_user: entry.receiver_id === user.user_id, status: entry.status || (entry.receiver_id === user.user_id ? 'pending' : 'active') }));
    friends = friendRows.map((entry) => personNames.get(entry.friend_id) && ({ id: entry.friend_id, ...personNames.get(entry.friend_id) })).filter(Boolean);
    movies = movieRows;
  } catch {
    unavailable = true;
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-10 text-foreground">
      <header className="flex flex-col gap-3"><Link href="/dashboard" className="self-start text-sm text-muted-foreground underline underline-offset-4">Back to dashboard</Link><p className="m-0 text-sm uppercase tracking-widest text-muted-foreground">Live room</p><h1 className="m-0 text-left text-4xl font-semibold">Watch Together</h1><p className="m-0 max-w-2xl leading-relaxed text-muted-foreground">Invite a friend, join the same session, and synchronize playback and private room chat.</p></header>
      {unavailable ? <p className="rounded-lg border border-border bg-card p-5" role="status">Watch Together data is unavailable. Check the MongoDB connection and try again.</p> : <WatchTogetherClient initialSessions={sessions} friends={friends} movies={movies} token={createRealtimeToken(user.user_id)} socketUrl={process.env.BACKEND_URL || (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:4000' : '')} />}
    </main>
  );
}

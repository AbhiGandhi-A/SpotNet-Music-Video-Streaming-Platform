import { createHmac } from 'node:crypto';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LiveMovieClient } from '../../components/live-movie-client';
import { getSession } from '../../lib/auth';
import { getDb } from '../../lib/db';

export const metadata = { title: 'Live movie | SpotNet' };

function createRealtimeToken(userId) {
  const secret = process.env.SECRET_KEY;
  if (!secret) return null;
  const body = Buffer.from(JSON.stringify({ appUserId: userId, expiresAt: Math.floor(Date.now() / 1000) + 300 })).toString('base64url');
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

export default async function LiveMoviePage() {
  const session = await getSession();
  if (!session) redirect('/login');
  let movie = null;
  let isAdmin = false;
  try {
    const db = await getDb();
    const [user, subscription, setting] = await Promise.all([
      db.collection('users').findOne({ id: session.user_id }, { projection: { id: 1, role: 1, is_admin: 1 } }),
      db.collection('user_subscriptions').findOne({ user_id: session.user_id, end_date: { $gte: new Date() } }, { projection: { id: 1 } }),
      db.collection('platform_settings').findOne({ key: 'live_movie_id' }, { projection: { value: 1 } }),
    ]);
    if (!subscription) redirect('/purchase_subscription');
    isAdmin = Boolean(user?.is_admin || user?.role === 'admin');
    const movieId = setting?.value;
    if (Number.isSafeInteger(movieId)) {
      const record = await db.collection('movies').findOne({ id: movieId, file_path: { $exists: true, $nin: ['', null] } }, { projection: { _id: 0, id: 1, title: 1 } });
      if (record) movie = record;
    }
  } catch (error) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) throw error;
    return <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-6 px-4 py-10 text-foreground"><Link href="/dashboard">Back to dashboard</Link><h1 className="text-left">Live movie</h1><p className="rounded-lg border border-border bg-card p-5" role="status">Live movie details are unavailable. Check the database connection and try again.</p></main>;
  }

  return <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-10 text-foreground"><header className="flex flex-col gap-3"><Link href="/dashboard" className="self-start text-sm text-muted-foreground underline underline-offset-4">Back to dashboard</Link><p className="m-0 text-sm uppercase tracking-widest text-muted-foreground">SpotNet broadcast</p><h1 className="m-0 text-left text-4xl font-semibold">Live movie</h1><p className="m-0 leading-relaxed text-muted-foreground">Join the current broadcast. Administrators control playback for every connected subscriber.</p></header><LiveMovieClient initialMovie={movie} token={createRealtimeToken(session.user_id)} socketUrl={process.env.BACKEND_URL || (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:4000' : '')} isAdmin={isAdmin} /></main>;
}

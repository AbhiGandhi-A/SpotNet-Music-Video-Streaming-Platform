import { createHmac } from 'node:crypto';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChatsClient } from '../../components/chats-client';
import { getSession } from '../../lib/auth';
import { getDb } from '../../lib/db';

export const metadata = { title: 'Private chat | SpotNet' };

function createRealtimeToken(userId) {
  const secret = process.env.SECRET_KEY;
  if (!secret) return null;
  const body = Buffer.from(JSON.stringify({ appUserId: userId, expiresAt: Math.floor(Date.now() / 1000) + 300 })).toString('base64url');
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

export default async function ChatsPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  let friends = [];
  let unavailable = false;
  try {
    const db = await getDb();
    const rows = await db.collection('friends').find({ user_id: session.user_id }, { projection: { _id: 0, friend_id: 1 } }).toArray();
    const ids = rows.map((row) => row.friend_id).filter(Number.isSafeInteger);
    const people = ids.length ? await db.collection('users').find({ id: { $in: ids } }, { projection: { _id: 0, id: 1, name: 1, username: 1 } }).toArray() : [];
    const names = new Map(people.map((person) => [person.id, { name: person.name || person.username, username: person.username }]));
    friends = rows.map((row) => names.get(row.friend_id) && ({ id: row.friend_id, ...names.get(row.friend_id) })).filter(Boolean);
  } catch { unavailable = true; }

  return <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-10 text-foreground"><header className="flex flex-col gap-3"><Link href="/dashboard" className="self-start text-sm text-muted-foreground underline underline-offset-4">Back to dashboard</Link><p className="m-0 text-sm uppercase tracking-widest text-muted-foreground">Messages</p><h1 className="m-0 text-left text-4xl font-semibold">Private chat</h1><p className="m-0 max-w-2xl leading-relaxed text-muted-foreground">Conversations are limited to your accepted friends and delivered over your authenticated Socket.IO service.</p></header>{unavailable ? <p className="rounded-lg border border-border bg-card p-5" role="status">Private chat data is unavailable. Check the MongoDB connection and try again.</p> : <ChatsClient initialFriends={friends} token={createRealtimeToken(session.user_id)} socketUrl={process.env.BACKEND_URL || (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:4000' : '')} />}</main>;
}

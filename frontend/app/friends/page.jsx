import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FriendsClient } from '../../components/friends-client';
import { getSession } from '../../lib/auth';
import { getDb } from '../../lib/db';

export const metadata = { title: 'Friends | SpotNet' };

async function loadFriendData(userId, query) {
  const db = await getDb();
  const [friendRows, incomingRows, outgoingRows] = await Promise.all([
    db.collection('friends').find({ user_id: userId }, { projection: { _id: 0, friend_id: 1 } }).toArray(),
    db.collection('friend_requests').find({ receiver_id: userId, status: 'pending' }, { projection: { _id: 0, id: 1, sender_id: 1 } }).toArray(),
    db.collection('friend_requests').find({ sender_id: userId, status: 'pending' }, { projection: { _id: 0, receiver_id: 1 } }).toArray(),
  ]);
  const linkedIds = [...new Set([...friendRows.map((row) => row.friend_id), ...incomingRows.map((row) => row.sender_id)])];
  const linkedUsers = linkedIds.length ? await db.collection('users').find({ id: { $in: linkedIds } }, { projection: { _id: 0, id: 1, name: 1, username: 1 } }).toArray() : [];
  const publicUser = (user) => ({ id: user.id, name: user.name || user.username, username: user.username });
  const users = new Map(linkedUsers.map((user) => [user.id, publicUser(user)]));
  let results = [];
  if (query) {
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matcher = { $regex: escaped, $options: 'i' };
    const excluded = [...new Set([userId, ...friendRows.map((row) => row.friend_id), ...incomingRows.map((row) => row.sender_id), ...outgoingRows.map((row) => row.receiver_id)])];
    const matches = await db.collection('users').find({ id: { $nin: excluded }, $or: [{ name: matcher }, { username: matcher }] }, { projection: { _id: 0, id: 1, name: 1, username: 1 } }).limit(20).toArray();
    results = matches.map(publicUser);
  }
  return {
    friends: friendRows.map((row) => users.get(row.friend_id)).filter(Boolean),
    requests: incomingRows.map((row) => ({ id: row.id, sender: users.get(row.sender_id) })).filter((row) => row.sender),
    results,
  };
}

export default async function FriendsPage({ searchParams }) {
  const session = await getSession();
  if (!session) redirect('/login');
  const params = await searchParams;
  const query = typeof params?.q === 'string' ? params.q.trim().slice(0, 100) : '';
  let data = { friends: [], requests: [], results: [] };
  let unavailable = false;
  try { data = await loadFriendData(session.user_id, query); } catch { unavailable = true; }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-8 px-4 py-10 text-foreground">
      <header className="flex flex-col gap-3">
        <Link href="/dashboard" className="self-start text-sm text-muted-foreground underline underline-offset-4">Back to dashboard</Link>
        <p className="m-0 text-sm uppercase tracking-widest text-muted-foreground">Community</p>
        <h1 className="m-0 text-left text-4xl font-semibold">Friends</h1>
      </header>
      {unavailable ? <p className="rounded-lg border border-border bg-card p-5" role="status">Friends and requests are unavailable. Check the database connection and try again.</p> : <FriendsClient {...data} query={query} />}
    </main>
  );
}

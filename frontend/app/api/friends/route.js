import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/auth';
import { getDb } from '../../../lib/db';
import { nextSequence } from '../../../lib/users';

const safeUser = (user) => user && ({ id: user.id, name: user.name || user.username, username: user.username });
const parseId = (value) => { const id = Number(value); return Number.isSafeInteger(id) && id > 0 ? id : null; };

export async function GET(request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const db = await getDb();
    const query = new URL(request.url).searchParams.get('q')?.trim().slice(0, 100) || '';
    const [friendRows, incomingRows, outgoingRows] = await Promise.all([
      db.collection('friends').find({ user_id: session.user_id }, { projection: { _id: 0, friend_id: 1 } }).toArray(),
      db.collection('friend_requests').find({ receiver_id: session.user_id, status: 'pending' }, { projection: { _id: 0, id: 1, sender_id: 1 } }).toArray(),
      db.collection('friend_requests').find({ sender_id: session.user_id, status: 'pending' }, { projection: { _id: 0, receiver_id: 1 } }).toArray(),
    ]);
    const ids = [...new Set([...friendRows.map((row) => row.friend_id), ...incomingRows.map((row) => row.sender_id)])];
    const linkedUsers = ids.length ? await db.collection('users').find({ id: { $in: ids } }, { projection: { _id: 0, id: 1, name: 1, username: 1 } }).toArray() : [];
    const users = new Map(linkedUsers.map((user) => [user.id, safeUser(user)]));
    const friends = friendRows.map((row) => users.get(row.friend_id)).filter(Boolean);
    const requests = incomingRows.map((row) => ({ id: row.id, sender: users.get(row.sender_id) })).filter((row) => row.sender);
    let results = [];
    if (query) {
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const matcher = { $regex: escaped, $options: 'i' };
      const exclude = new Set([session.user_id, ...friendRows.map((row) => row.friend_id), ...incomingRows.map((row) => row.sender_id), ...outgoingRows.map((row) => row.receiver_id)]);
      const matches = await db.collection('users').find({ id: { $nin: [...exclude] }, $or: [{ username: matcher }, { name: matcher }] }, { projection: { _id: 0, id: 1, name: 1, username: 1 } }).limit(20).toArray();
      results = matches.map(safeUser);
    }
    return NextResponse.json({ friends, requests, results });
  } catch {
    return NextResponse.json({ error: 'Friends service is temporarily unavailable.' }, { status: 503 });
  }
}

export async function POST(request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const body = await request.json().catch(() => null);
    const action = body?.action;
    const db = await getDb();

    if (action === 'request') {
      const receiverId = parseId(body?.user_id);
      if (!receiverId || receiverId === session.user_id) return NextResponse.json({ error: 'Choose another valid account.' }, { status: 400 });
      const target = await db.collection('users').findOne({ id: receiverId }, { projection: { id: 1 } });
      if (!target) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
      const existingFriend = await db.collection('friends').findOne({ user_id: session.user_id, friend_id: receiverId }, { projection: { id: 1 } });
      if (existingFriend) return NextResponse.json({ error: 'You are already friends.' }, { status: 409 });
      const existingRequest = await db.collection('friend_requests').findOne({ status: 'pending', $or: [{ sender_id: session.user_id, receiver_id: receiverId }, { sender_id: receiverId, receiver_id: session.user_id }] }, { projection: { id: 1 } });
      if (existingRequest) return NextResponse.json({ error: 'A pending friend request already exists.' }, { status: 409 });
      await db.collection('friend_requests').insertOne({ id: await nextSequence('friend_requests'), sender_id: session.user_id, receiver_id: receiverId, status: 'pending', created_at: new Date() });
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    if (action === 'accept' || action === 'reject') {
      const requestId = parseId(body?.request_id);
      if (!requestId) return NextResponse.json({ error: 'Invalid friend request.' }, { status: 400 });
      const friendshipRequest = await db.collection('friend_requests').findOne({ id: requestId, receiver_id: session.user_id, status: 'pending' });
      if (!friendshipRequest) return NextResponse.json({ error: 'Friend request not found.' }, { status: 404 });
      const status = action === 'accept' ? 'accepted' : 'rejected';
      await db.collection('friend_requests').updateOne({ id: requestId, receiver_id: session.user_id, status: 'pending' }, { $set: { status, updated_at: new Date() } });
      if (action === 'accept') {
        const pairs = [[friendshipRequest.sender_id, session.user_id], [session.user_id, friendshipRequest.sender_id]];
        for (const [userId, friendId] of pairs) {
          const exists = await db.collection('friends').findOne({ user_id: userId, friend_id: friendId }, { projection: { id: 1 } });
          if (!exists) await db.collection('friends').insertOne({ id: await nextSequence('friends'), user_id: userId, friend_id: friendId, created_at: new Date() });
        }
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'remove') {
      const friendId = parseId(body?.user_id);
      if (!friendId || friendId === session.user_id) return NextResponse.json({ error: 'Invalid friend.' }, { status: 400 });
      await Promise.all([
        db.collection('friends').deleteMany({ user_id: session.user_id, friend_id: friendId }),
        db.collection('friends').deleteMany({ user_id: friendId, friend_id: session.user_id }),
        db.collection('friend_requests').updateMany({ status: 'accepted', $or: [{ sender_id: session.user_id, receiver_id: friendId }, { sender_id: friendId, receiver_id: session.user_id }] }, { $set: { status: 'removed', updated_at: new Date() } }),
      ]);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unsupported friend action.' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Friends service is temporarily unavailable.' }, { status: 503 });
  }
}

import { NextResponse } from 'next/server';
import { getSession } from '../../../../../../lib/auth';
import { getDb } from '../../../../../../lib/db';

export async function GET(_request, { params }) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const sessionId = Number((await params).id);
    if (!Number.isSafeInteger(sessionId) || sessionId <= 0) return NextResponse.json({ error: 'Invalid room.' }, { status: 400 });
    const db = await getDb();
    const session = await db.collection('movie_sessions').findOne({ id: sessionId, status: { $nin: ['closed', 'rejected'] } }, { projection: { id: 1 } });
    if (!session) return NextResponse.json({ error: 'Room not found.' }, { status: 404 });
    const member = await db.collection('movie_participants').findOne({ session_id: sessionId, user_id: user.user_id }, { projection: { id: 1 } });
    if (!member) return NextResponse.json({ error: 'You are not a participant in this room.' }, { status: 403 });
    const messages = await db.collection('messages').find({ session_id: sessionId }, { projection: { _id: 0, id: 1, sender_id: 1, message: 1, timestamp: 1 } }).sort({ timestamp: 1 }).limit(100).toArray();
    const userIds = [...new Set(messages.map((message) => message.sender_id))];
    const people = userIds.length ? await db.collection('users').find({ id: { $in: userIds } }, { projection: { _id: 0, id: 1, name: 1, username: 1 } }).toArray() : [];
    const names = new Map(people.map((person) => [person.id, person.name || person.username || 'SpotNet user']));
    return NextResponse.json({ messages: messages.map((message) => ({ ...message, sender: names.get(message.sender_id) || 'SpotNet user', timestamp: message.timestamp?.toISOString?.() || null })) });
  } catch {
    return NextResponse.json({ error: 'Chat history is temporarily unavailable.' }, { status: 503 });
  }
}

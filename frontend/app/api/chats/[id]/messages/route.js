import { NextResponse } from 'next/server';
import { getSession } from '../../../../../lib/auth';
import { getDb } from '../../../../../lib/db';

const roomNameFor = (first, second) => `chat_${Math.min(first, second)}_${Math.max(first, second)}`;

export async function GET(_request, { params }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const roomId = Number((await params).id);
    if (!Number.isSafeInteger(roomId) || roomId <= 0) return NextResponse.json({ error: 'Invalid chat room.' }, { status: 400 });
    const db = await getDb();
    const room = await db.collection('chat_rooms').findOne({ id: roomId }, { projection: { id: 1, room_name: 1, user_ids: 1 } });
    const userIds = Array.isArray(room?.user_ids) ? room.user_ids : [];
    if (!room || (!userIds.includes(session.user_id) && typeof room.room_name === 'string' && !room.room_name.split('_').includes(String(session.user_id)))) return NextResponse.json({ error: 'Private chat room not found.' }, { status: 404 });
    const friendId = userIds.find((id) => id !== session.user_id) || room.room_name?.slice('chat_'.length).split('_').map(Number).find((id) => id !== session.user_id);
    if (!Number.isSafeInteger(friendId) || !(await db.collection('friends').findOne({ user_id: session.user_id, friend_id: friendId }, { projection: { id: 1 } }))) return NextResponse.json({ error: 'You are no longer a participant in this private chat.' }, { status: 403 });
    const messages = await db.collection('messages').find({ room_id: roomId, room_type: 'chat' }, { projection: { _id: 0, id: 1, sender_id: 1, message: 1, timestamp: 1 } }).sort({ timestamp: 1 }).limit(100).toArray();
    const names = await db.collection('users').find({ id: { $in: [...new Set(messages.map((item) => item.sender_id))] } }, { projection: { _id: 0, id: 1, name: 1, username: 1 } }).toArray();
    const nameMap = new Map(names.map((person) => [person.id, person.name || person.username || 'SpotNet user']));
    return NextResponse.json({ messages: messages.map((item) => ({ ...item, sender: nameMap.get(item.sender_id) || 'SpotNet user', timestamp: item.timestamp?.toISOString?.() || null })) });
  } catch {
    return NextResponse.json({ error: 'Private chat is temporarily unavailable.' }, { status: 503 });
  }
}

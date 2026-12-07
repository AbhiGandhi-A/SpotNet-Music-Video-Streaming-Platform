import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/auth';
import { getDb } from '../../../lib/db';
import { nextSequence } from '../../../lib/users';

const positiveId = (value) => { const id = Number(value); return Number.isSafeInteger(id) && id > 0 ? id : null; };
const roomNameFor = (first, second) => `chat_${Math.min(first, second)}_${Math.max(first, second)}`;

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const db = await getDb();
    const rows = await db.collection('friends').find({ user_id: session.user_id }, { projection: { _id: 0, friend_id: 1 } }).toArray();
    const ids = rows.map((row) => row.friend_id).filter(Number.isSafeInteger);
    const people = ids.length ? await db.collection('users').find({ id: { $in: ids } }, { projection: { _id: 0, id: 1, name: 1, username: 1 } }).toArray() : [];
    const rooms = ids.length ? await db.collection('chat_rooms').find({ room_name: { $in: ids.map((id) => roomNameFor(session.user_id, id)) } }, { projection: { _id: 0, id: 1, room_name: 1 } }).toArray() : [];
    const roomIds = new Map(rooms.map((room) => [room.room_name, room.id]));
    return NextResponse.json({ friends: people.map((person) => ({ id: person.id, name: person.name || person.username, username: person.username, room_id: roomIds.get(roomNameFor(session.user_id, person.id)) || null })) });
  } catch {
    return NextResponse.json({ error: 'Private chat is temporarily unavailable.' }, { status: 503 });
  }
}

export async function POST(request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const body = await request.json().catch(() => null);
    const friendId = positiveId(body?.friend_id);
    if (!friendId || friendId === session.user_id) return NextResponse.json({ error: 'Choose a valid friend.' }, { status: 400 });
    const db = await getDb();
    const friendship = await db.collection('friends').findOne({ user_id: session.user_id, friend_id: friendId }, { projection: { id: 1 } });
    if (!friendship) return NextResponse.json({ error: 'Private chats are available to friends only.' }, { status: 403 });
    const person = await db.collection('users').findOne({ id: friendId }, { projection: { _id: 0, id: 1, name: 1, username: 1 } });
    if (!person) return NextResponse.json({ error: 'Friend not found.' }, { status: 404 });
    const roomName = roomNameFor(session.user_id, friendId);
    let room = await db.collection('chat_rooms').findOne({ room_name: roomName });
    if (!room) {
      room = { _id: roomName, id: await nextSequence('chat_rooms'), room_name: roomName, user_ids: [session.user_id, friendId].sort((a, b) => a - b), created_at: new Date() };
      try {
        await db.collection('chat_rooms').insertOne(room);
      } catch (error) {
        if (error?.code !== 11000) throw error;
        room = await db.collection('chat_rooms').findOne({ room_name: roomName });
      }
    }
    return NextResponse.json({ room: { id: room.id, room_name: roomName, friend: { id: person.id, name: person.name || person.username, username: person.username } } }, { status: 200 });
  } catch {
    return NextResponse.json({ error: 'Private chat is temporarily unavailable.' }, { status: 503 });
  }
}

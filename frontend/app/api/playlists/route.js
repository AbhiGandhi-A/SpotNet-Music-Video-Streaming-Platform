import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/auth';
import { getDb } from '../../../lib/db';
import { nextSequence } from '../../../lib/users';

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const db = await getDb();
    const playlists = await db.collection('playlists').find({ user_id: session.user_id }, { projection: { _id: 0, id: 1, name: 1 } }).sort({ id: -1 }).toArray();
    return NextResponse.json({ playlists });
  } catch {
    return NextResponse.json({ error: 'Playlist service is temporarily unavailable.' }, { status: 503 });
  }
}

export async function POST(request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 100) return NextResponse.json({ error: 'Playlist name must be 1–100 characters.' }, { status: 400 });

    const db = await getDb();
    const duplicate = await db.collection('playlists').findOne({ user_id: session.user_id, name }, { projection: { id: 1 } });
    if (duplicate) return NextResponse.json({ error: 'A playlist with that name already exists.' }, { status: 409 });
    const playlist = { id: await nextSequence('playlists'), name, user_id: session.user_id };
    await db.collection('playlists').insertOne(playlist);
    return NextResponse.json({ playlist: { id: playlist.id, name: playlist.name, items: [] } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Playlist service is temporarily unavailable.' }, { status: 503 });
  }
}

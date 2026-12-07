import { NextResponse } from 'next/server';
import { getSession } from '../../../../../lib/auth';
import { getDb } from '../../../../../lib/db';
import { nextSequence } from '../../../../../lib/users';

function parseId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function validateRequest(request, params) {
  const session = await getSession();
  if (!session) return { response: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }) };
  const playlistId = parseId((await params).id);
  const body = await request.json().catch(() => null);
  const itemId = parseId(body?.item_id);
  const type = body?.item_type;
  if (!playlistId || !itemId || !['movie', 'song'].includes(type)) return { response: NextResponse.json({ error: 'Choose a valid movie or song.' }, { status: 400 }) };
  const db = await getDb();
  const playlist = await db.collection('playlists').findOne({ id: playlistId, user_id: session.user_id }, { projection: { id: 1 } });
  if (!playlist) return { response: NextResponse.json({ error: 'Playlist not found.' }, { status: 404 }) };
  const collection = type === 'movie' ? 'movies' : 'songs';
  const item = await db.collection(collection).findOne({ id: itemId }, { projection: { _id: 0, id: 1, title: 1, song_name: 1 } });
  if (!item) return { response: NextResponse.json({ error: 'Media item not found.' }, { status: 404 }) };
  return { db, playlistId, itemId, type, item };
}

export async function POST(request, { params }) {
  try {
    const input = await validateRequest(request, params);
    if (input.response) return input.response;
    const { db, playlistId, itemId, type, item } = input;
    const key = `${type}_id`;
    const items = db.collection('playlist_items');
    const duplicate = await items.findOne({ playlist_id: playlistId, [key]: itemId }, { projection: { id: 1 } });
    if (duplicate) return NextResponse.json({ error: 'This item is already in the playlist.' }, { status: 409 });
    await items.insertOne({ id: await nextSequence('playlist_items'), playlist_id: playlistId, [key]: itemId });
    return NextResponse.json({ item: { type, itemId, title: item.title || item.song_name || 'Untitled song' } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Playlist service is temporarily unavailable.' }, { status: 503 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const input = await validateRequest(request, params);
    if (input.response) return input.response;
    const { db, playlistId, itemId, type } = input;
    const result = await db.collection('playlist_items').deleteOne({ playlist_id: playlistId, [`${type}_id`]: itemId });
    if (!result.deletedCount) return NextResponse.json({ error: 'Media item was not in this playlist.' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Playlist service is temporarily unavailable.' }, { status: 503 });
  }
}

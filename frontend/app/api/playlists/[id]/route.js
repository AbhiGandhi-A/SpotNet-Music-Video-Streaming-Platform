import { NextResponse } from 'next/server';
import { getSession } from '../../../../lib/auth';
import { getDb } from '../../../../lib/db';

function parseId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function GET(_request, { params }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const id = parseId((await params).id);
    if (!id) return NextResponse.json({ error: 'Invalid playlist ID.' }, { status: 400 });
    const db = await getDb();
    const playlist = await db.collection('playlists').findOne({ id, user_id: session.user_id }, { projection: { _id: 0, id: 1, name: 1 } });
    if (!playlist) return NextResponse.json({ error: 'Playlist not found.' }, { status: 404 });
    const rows = await db.collection('playlist_items').find({ playlist_id: id }, { projection: { _id: 0, id: 1, movie_id: 1, song_id: 1 } }).toArray();
    const movieIds = rows.map((row) => row.movie_id).filter(Number.isSafeInteger);
    const songIds = rows.map((row) => row.song_id).filter(Number.isSafeInteger);
    const [movies, songs] = await Promise.all([
      movieIds.length ? db.collection('movies').find({ id: { $in: movieIds } }, { projection: { _id: 0, id: 1, title: 1 } }).toArray() : [],
      songIds.length ? db.collection('songs').find({ id: { $in: songIds } }, { projection: { _id: 0, id: 1, title: 1, song_name: 1 } }).toArray() : [],
    ]);
    const movieMap = new Map(movies.map((item) => [item.id, item.title]));
    const songMap = new Map(songs.map((item) => [item.id, item.title || item.song_name || 'Untitled song']));
    return NextResponse.json({ playlist: { ...playlist, items: rows.map((row) => ({ id: row.id, type: row.movie_id ? 'movie' : 'song', itemId: row.movie_id || row.song_id, title: row.movie_id ? movieMap.get(row.movie_id) || 'Unavailable movie' : songMap.get(row.song_id) || 'Unavailable song' })) } });
  } catch {
    return NextResponse.json({ error: 'Playlist service is temporarily unavailable.' }, { status: 503 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const id = parseId((await params).id);
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!id || !name || name.length > 100) return NextResponse.json({ error: 'A valid playlist ID and name are required.' }, { status: 400 });
    const db = await getDb();
    const existing = await db.collection('playlists').findOne({ id, user_id: session.user_id }, { projection: { id: 1 } });
    if (!existing) return NextResponse.json({ error: 'Playlist not found.' }, { status: 404 });
    const duplicate = await db.collection('playlists').findOne({ user_id: session.user_id, name, id: { $ne: id } }, { projection: { id: 1 } });
    if (duplicate) return NextResponse.json({ error: 'A playlist with that name already exists.' }, { status: 409 });
    await db.collection('playlists').updateOne({ id, user_id: session.user_id }, { $set: { name } });
    return NextResponse.json({ playlist: { id, name } });
  } catch {
    return NextResponse.json({ error: 'Playlist service is temporarily unavailable.' }, { status: 503 });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const id = parseId((await params).id);
    if (!id) return NextResponse.json({ error: 'Invalid playlist ID.' }, { status: 400 });
    const db = await getDb();
    const result = await db.collection('playlists').deleteOne({ id, user_id: session.user_id });
    if (!result.deletedCount) return NextResponse.json({ error: 'Playlist not found.' }, { status: 404 });
    await db.collection('playlist_items').deleteMany({ playlist_id: id });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Playlist service is temporarily unavailable.' }, { status: 503 });
  }
}

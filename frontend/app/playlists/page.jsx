import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PlaylistsClient } from '../../components/playlists-client';
import { getSession } from '../../lib/auth';
import { getDb } from '../../lib/db';

export const metadata = { title: 'Playlists | SpotNet' };

async function getPlaylists(userId) {
  const db = await getDb();
  const playlists = await db.collection('playlists').find({ user_id: userId }, { projection: { _id: 0, id: 1, name: 1 } }).sort({ id: -1 }).toArray();
  if (!playlists.length) return [];
  const playlistIds = playlists.map((playlist) => playlist.id);
  const rows = await db.collection('playlist_items').find({ playlist_id: { $in: playlistIds } }, { projection: { _id: 0, id: 1, playlist_id: 1, movie_id: 1, song_id: 1 } }).toArray();
  const movieIds = rows.map((row) => row.movie_id).filter(Number.isSafeInteger);
  const songIds = rows.map((row) => row.song_id).filter(Number.isSafeInteger);
  const [movies, songs] = await Promise.all([
    movieIds.length ? db.collection('movies').find({ id: { $in: movieIds } }, { projection: { _id: 0, id: 1, title: 1 } }).toArray() : [],
    songIds.length ? db.collection('songs').find({ id: { $in: songIds } }, { projection: { _id: 0, id: 1, title: 1, song_name: 1 } }).toArray() : [],
  ]);
  const movieMap = new Map(movies.map((movie) => [movie.id, movie.title || 'Untitled movie']));
  const songMap = new Map(songs.map((song) => [song.id, song.title || song.song_name || 'Untitled song']));
  return playlists.map((playlist) => ({
    ...playlist,
    items: rows.filter((row) => row.playlist_id === playlist.id).map((row) => ({
      type: row.movie_id ? 'movie' : 'song',
      itemId: row.movie_id || row.song_id,
      title: row.movie_id ? movieMap.get(row.movie_id) || 'Unavailable movie' : songMap.get(row.song_id) || 'Unavailable song',
    })),
  }));
}

export default async function PlaylistsPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  let playlists = [];
  let unavailable = false;
  try { playlists = await getPlaylists(session.user_id); } catch { unavailable = true; }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-8 px-4 py-10 text-foreground">
      <header className="flex flex-col gap-3">
        <Link href="/dashboard" className="self-start text-sm text-muted-foreground underline underline-offset-4">Back to dashboard</Link>
        <p className="m-0 text-sm uppercase tracking-widest text-muted-foreground">Your library</p>
        <h1 className="m-0 text-left text-4xl font-semibold">Playlists</h1>
        <p className="m-0 leading-relaxed text-muted-foreground">Collect your saved movies and songs in one place.</p>
      </header>
      {unavailable ? <p className="rounded-lg border border-border bg-card p-5" role="status">Playlist data is unavailable. Check that the MongoDB connection is configured.</p> : <PlaylistsClient initialPlaylists={playlists} />}
    </main>
  );
}

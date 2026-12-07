import Link from 'next/link';
import { getDb } from '../../lib/db';

export const metadata = { title: 'Search SpotNet' };

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function search(query) {
  if (!query) return { movies: [], songs: [], users: [] };
  const db = await getDb();
  const expression = { $regex: escapeRegex(query), $options: 'i' };
  const [movies, songs, users] = await Promise.all([
    db.collection('movies').find({ title: expression }, { projection: { _id: 0, id: 1, title: 1, category: 1 } }).limit(20).toArray(),
    db.collection('songs').find({ $or: [{ title: expression }, { song_name: expression }] }, { projection: { _id: 0, id: 1, title: 1, song_name: 1, category: 1 } }).limit(20).toArray(),
    db.collection('users').find({ $or: [{ username: expression }, { name: expression }] }, { projection: { _id: 0, id: 1, username: 1, name: 1 } }).limit(20).toArray(),
  ]);
  return { movies, songs, users };
}

export default async function SearchPage({ searchParams }) {
  const params = await searchParams;
  const query = typeof params?.q === 'string' ? params.q.trim().slice(0, 100) : '';
  let results = { movies: [], songs: [], users: [] };
  let unavailable = false;
  if (query) {
    try { results = await search(query); } catch { unavailable = true; }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-10 text-foreground">
      <header className="flex flex-col gap-3">
        <Link href="/dashboard" className="self-start text-sm text-muted-foreground underline underline-offset-4">Back to dashboard</Link>
        <p className="m-0 text-sm uppercase tracking-widest text-muted-foreground">Discover</p>
        <h1 className="m-0 text-left text-4xl font-semibold">Search SpotNet</h1>
        <form className="flex flex-wrap gap-3" action="/search" role="search">
          <label className="sr-only" htmlFor="search-query">Movies, songs, or people</label>
          <input id="search-query" name="q" defaultValue={query} maxLength={100} placeholder="Movies, songs, or people" className="min-w-0 flex-1" />
          <button type="submit">Search</button>
        </form>
      </header>
      {unavailable ? <p className="rounded-lg border border-border bg-card p-5" role="status">Search is unavailable. Check the database connection and try again.</p> : query ? (
        <div className="flex flex-col gap-8">
          <section className="flex flex-col gap-3"><h2 className="text-xl font-semibold">Movies</h2>{results.movies.length ? <ul className="flex list-none flex-col gap-2 p-0">{results.movies.map((item) => <li key={item.id} className="rounded-md border border-border bg-card p-3"><Link href={`/movie/${item.id}`} className="font-medium underline underline-offset-4">{item.title}</Link><span className="ml-3 text-sm text-muted-foreground">{item.category || 'Movie'}</span></li>)}</ul> : <p className="text-muted-foreground">No matching movies.</p>}</section>
          <section className="flex flex-col gap-3"><h2 className="text-xl font-semibold">Songs</h2>{results.songs.length ? <ul className="flex list-none flex-col gap-2 p-0">{results.songs.map((item) => <li key={item.id} className="rounded-md border border-border bg-card p-3"><Link href={`/song/${item.id}`} className="font-medium underline underline-offset-4">{item.title || item.song_name || 'Untitled song'}</Link><span className="ml-3 text-sm text-muted-foreground">{item.category || 'Song'}</span></li>)}</ul> : <p className="text-muted-foreground">No matching songs.</p>}</section>
          <section className="flex flex-col gap-3"><h2 className="text-xl font-semibold">People</h2>{results.users.length ? <ul className="flex list-none flex-col gap-2 p-0">{results.users.map((user) => <li key={user.id} className="rounded-md border border-border bg-card p-3"><span className="font-medium">{user.name || user.username}</span><span className="ml-3 text-sm text-muted-foreground">@{user.username}</span></li>)}</ul> : <p className="text-muted-foreground">No matching people.</p>}</section>
        </div>
      ) : <p className="text-muted-foreground">Search movies, songs, and people by title or name.</p>}
    </main>
  );
}

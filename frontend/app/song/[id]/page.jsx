import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSession } from '../../../lib/auth';
import { getActiveSubscription } from '../../../lib/users';
import { getSongDetails } from '../../../lib/media-details';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const song = await getSongDetails(Number(id)).catch(() => null);
  return { title: song ? `${song.title} | SpotNet` : 'Song | SpotNet' };
}

export default async function SongPage({ params }) {
  const { id } = await params;
  const songId = Number(id);
  if (!Number.isSafeInteger(songId) || songId <= 0) notFound();

  const [song, session] = await Promise.all([getSongDetails(songId), getSession()]);
  if (!song) notFound();

  const subscription = session ? await getActiveSubscription(session.user_id).catch(() => null) : null;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-10 text-foreground md:flex-row md:items-start">
      {song.movie?.posterDataUrl ? (
        <img className="w-full max-w-sm rounded-lg object-cover" src={song.movie.posterDataUrl} alt={`${song.movie.title || song.title} artwork`} />
      ) : (
        <div className="flex aspect-square w-full max-w-sm items-center justify-center rounded-lg border border-border bg-card p-8 text-center text-muted-foreground" role="img" aria-label="Artwork unavailable">
          Artwork unavailable
        </div>
      )}
      <section className="flex min-w-0 flex-1 flex-col gap-5">
        <Link href="/songs_page" className="text-sm text-muted-foreground underline underline-offset-4">Back to songs</Link>
        <header className="flex flex-col gap-2">
          <p className="text-sm uppercase tracking-widest text-muted-foreground">Song</p>
          <h1 className="text-balance text-left text-4xl font-semibold text-foreground">{song.title}</h1>
          <p className="text-muted-foreground">{[song.category, song.language].filter(Boolean).join(' · ') || 'Details unavailable'}</p>
        </header>
        {song.movie && <p>From <Link className="text-primary underline underline-offset-4" href={`/movie/${song.movie.id}`}>{song.movie.title}</Link></p>}
        {session && subscription ? (
          <audio className="w-full" controls preload="none" src={`/api/song/${song.id}/play`} aria-label={`Play ${song.title}`}>
            Your browser does not support the audio player.
          </audio>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-5">
            <p className="m-0">{session ? 'An active subscription is required to play or download this song.' : 'Sign in and subscribe to play or download this song.'}</p>
            <Link className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground" href={session ? '/purchase_subscription' : '/login'}>
              {session ? 'View subscription plans' : 'Sign in'}
            </Link>
          </div>
        )}
        {session && subscription && (
          <a className="self-start rounded-md border border-border px-4 py-2 font-medium hover:bg-muted" href={`/api/song/${song.id}/download`}>Download song</a>
        )}
        {song.releaseDate && <p className="text-sm text-muted-foreground">Released {new Date(song.releaseDate).toLocaleDateString()}</p>}
      </section>
    </main>
  );
}

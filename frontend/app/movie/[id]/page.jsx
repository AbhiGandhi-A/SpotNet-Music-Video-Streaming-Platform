import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CommentForm } from '../../../components/media/comment-form';
import { CommentsSection } from '../../../components/media/comments-section';
import { MovieActions } from '../../../components/media/movie-actions';
import { RatingForm } from '../../../components/media/rating-form';
import { SongList } from '../../../components/media/song-list';
import { getSession } from '../../../lib/auth';
import { getMovieDetails } from '../../../lib/media-details';

export default async function MoviePage({ params }) {
  const { id } = await params;
  const movieId = Number(id);
  if (!Number.isInteger(movieId)) notFound();

  const [details, session] = await Promise.all([getMovieDetails(movieId), getSession()]);
  if (!details) notFound();

  const { movie, averageRating, totalRatings, comments, songs } = details;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8 md:flex-row md:py-12">
        {movie.posterDataUrl && (
          <img
            src={movie.posterDataUrl}
            alt={`${movie.title} poster`}
            className="w-full max-w-xs self-start rounded-lg md:w-72"
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-8">
          <header className="flex flex-col gap-3">
            <h1 className="text-balance text-3xl font-semibold">{movie.title}</h1>
            <p className="text-muted-foreground">
              {movie.language} · {movie.category}
            </p>
            <p className="leading-relaxed">{movie.description}</p>
          </header>

          <MovieActions movieId={movie.id} title={movie.title} />

          <section aria-labelledby="ratings-heading" className="flex flex-col gap-3">
            <h2 id="ratings-heading" className="text-xl font-semibold">
              Ratings
            </h2>
            <p>
              {totalRatings
                ? `Rating: ${Math.round(averageRating)} / 5 (${totalRatings})`
                : 'No ratings yet.'}
            </p>
            {session ? (
              <RatingForm movieId={movie.id} />
            ) : (
              <p>
                <Link href="/login" className="text-primary underline underline-offset-4">
                  Log in
                </Link>{' '}
                to rate this movie.
              </p>
            )}
          </section>

          <CommentsSection comments={comments} />

          {session ? (
            <CommentForm movieId={movie.id} />
          ) : (
            <p>
              <Link href="/login" className="text-primary underline underline-offset-4">
                Log in
              </Link>{' '}
              to leave a comment.
            </p>
          )}

          <SongList songs={songs} />
        </div>
      </div>
    </main>
  );
}

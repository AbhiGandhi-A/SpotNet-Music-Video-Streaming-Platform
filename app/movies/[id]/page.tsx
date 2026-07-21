'use client';

import { useEffect, useState } from 'react';
import Navigation from '@/components/Navigation';
import Link from 'next/link';
import axios from 'axios';

export default function MovieDetailsPage({ params }: { params: { id: string } }) {
  const [movie, setMovie] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');

  useEffect(() => {
    const fetchMovie = async () => {
      try {
        const res = await axios.get(`/api/content/movies/${params.id}`);
        setMovie(res.data.movie);
      } catch (error) {
        console.error('Failed to fetch movie:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchMovie();
  }, [params.id]);

  const handleRate = async (ratingValue: number) => {
    try {
      await axios.post('/api/content/rate', {
        contentId: parseInt(params.id),
        contentType: 'movie',
        rating: ratingValue,
      });
      setRating(ratingValue);
    } catch (error) {
      console.error('Failed to rate:', error);
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      await axios.post('/api/content/comment', {
        contentId: parseInt(params.id),
        contentType: 'movie',
        text: comment,
      });
      setComment('');
      // Refresh comments - in production, use SWR for better UX
    } catch (error) {
      console.error('Failed to post comment:', error);
    }
  };

  if (loading) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin">Loading...</div>
        </div>
      </>
    );
  }

  if (!movie) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-3xl font-bold mb-4">Movie Not Found</h1>
            <Link href="/movies" className="text-primary hover:text-red-500">
              Back to Movies
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-dark">
        <div className="container-custom py-12">
          <div className="grid md:grid-cols-3 gap-8 mb-12">
            {/* Movie Image */}
            <div>
              <img
                src={movie.thumbnail}
                alt={movie.title}
                className="w-full rounded-lg mb-4 card-shadow"
              />
              <Link
                href={`/movies/${movie.id}/watch`}
                className="block text-center bg-primary hover:bg-red-600 text-white py-3 rounded-lg font-semibold transition"
              >
                Watch Now
              </Link>
            </div>

            {/* Movie Details */}
            <div className="md:col-span-2">
              <h1 className="text-4xl font-bold mb-4">{movie.title}</h1>

              <div className="flex gap-4 mb-6 text-sm">
                <span className="px-3 py-1 bg-gray-700 rounded">{movie.category}</span>
                <span className="px-3 py-1 bg-gray-700 rounded">{movie.language}</span>
                {movie.isPremium && (
                  <span className="px-3 py-1 bg-primary/20 text-primary rounded">PREMIUM</span>
                )}
              </div>

              <div className="mb-6">
                <p className="text-gray-400 mb-2">Release Date</p>
                <p className="text-lg">{new Date(movie.releaseDate).toLocaleDateString()}</p>
              </div>

              <div className="mb-6">
                <p className="text-gray-400 mb-2">Duration</p>
                <p className="text-lg">{Math.floor(movie.duration / 60)}h {movie.duration % 60}m</p>
              </div>

              <div className="mb-6">
                <p className="text-gray-400 mb-2">Rating</p>
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold">{movie.rating.toFixed(1)}</span>
                  <span className="text-gray-400">({movie.ratingCount} ratings)</span>
                </div>
              </div>

              <div className="mb-6">
                <p className="text-gray-400 mb-2">Rate this movie</p>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      onClick={() => handleRate(star)}
                      className={`text-3xl transition ${
                        star <= rating ? 'text-primary' : 'text-gray-600 hover:text-primary'
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-gray-400 mb-2">Description</p>
                <p className="text-gray-300 leading-relaxed">{movie.description}</p>
              </div>
            </div>
          </div>

          {/* Comments Section */}
          <div className="bg-gray-800 rounded-lg p-8 card-shadow">
            <h2 className="text-2xl font-bold mb-6">Comments</h2>

            {/* Comment Form */}
            <form onSubmit={handleComment} className="mb-8">
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your thoughts about this movie..."
                rows={3}
                className="w-full mb-4"
              />
              <button
                type="submit"
                disabled={!comment.trim()}
                className="bg-primary hover:bg-red-600 disabled:bg-gray-600 text-white px-6 py-2 rounded transition"
              >
                Post Comment
              </button>
            </form>

            {/* Comments List */}
            <div className="space-y-4">
              {movie.comments && movie.comments.length > 0 ? (
                movie.comments.map((comment: any) => (
                  <div key={comment.id} className="bg-gray-700/50 rounded-lg p-4">
                    <p className="text-gray-300 mb-2">{comment.text}</p>
                    <p className="text-gray-500 text-sm">
                      Posted {new Date(comment.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-gray-400">No comments yet. Be the first to comment!</p>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

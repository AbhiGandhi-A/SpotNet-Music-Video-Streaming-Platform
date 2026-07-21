'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navigation from '@/components/Navigation';
import Link from 'next/link';
import axios from 'axios';

export default function WatchMoviePage({ params }: { params: { id: string } }) {
  const [movie, setMovie] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    const fetchMovie = async () => {
      try {
        const res = await axios.get(`/api/content/movies/${params.id}`);
        setMovie(res.data.movie);
      } catch (error: any) {
        if (error.response?.status === 403) {
          setError('This is premium content. Please subscribe to watch.');
        } else {
          setError('Failed to load movie');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchMovie();
  }, [params.id]);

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

  if (error) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4">{error}</h1>
            {error.includes('premium') && (
              <div className="flex gap-4 justify-center">
                <Link href="/subscription" className="bg-primary hover:bg-red-600 text-white px-6 py-2 rounded">
                  Get Premium
                </Link>
                <Link href="/movies" className="border border-primary text-primary hover:bg-primary/10 px-6 py-2 rounded">
                  Back to Movies
                </Link>
              </div>
            )}
          </div>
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
          <div className="mb-4">
            <Link href={`/movies/${movie.id}`} className="text-primary hover:text-red-500">
              ← Back to Details
            </Link>
          </div>

          <div className="bg-black rounded-lg overflow-hidden card-shadow mb-8">
            <div className="aspect-video bg-gray-900 flex items-center justify-center">
              <video
                controls
                autoPlay
                className="w-full h-full"
                poster={movie.thumbnail}
              >
                <source src={movie.videoUrl} type="video/mp4" />
                Your browser does not support the video tag.
              </video>
            </div>
          </div>

          <div>
            <h1 className="text-3xl font-bold mb-4">{movie.title}</h1>
            <p className="text-gray-300 mb-4">{movie.description}</p>
            <div className="flex gap-4 text-sm text-gray-400">
              <span>
                <strong>Duration:</strong> {Math.floor(movie.duration / 60)}h {movie.duration % 60}m
              </span>
              <span>
                <strong>Release Date:</strong> {new Date(movie.releaseDate).toLocaleDateString()}
              </span>
              <span>
                <strong>Category:</strong> {movie.category}
              </span>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

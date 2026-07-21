'use client';

import { useEffect, useState } from 'react';
import Navigation from '@/components/Navigation';
import Link from 'next/link';
import axios from 'axios';

export default function SongDetailsPage({ params }: { params: { id: string } }) {
  const [song, setSong] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const fetchSong = async () => {
      try {
        // Note: We'll need to create a GET endpoint for individual songs
        // For now, this fetches from the songs list
        const res = await axios.get(`/api/content/songs?search=${params.id}`);
        // In production, create a `/api/content/songs/[id]` endpoint
        setSong(res.data.songs[0] || null);
      } catch (error) {
        console.error('Failed to fetch song:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchSong();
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

  if (!song) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-3xl font-bold mb-4">Song Not Found</h1>
            <Link href="/songs" className="text-primary hover:text-red-500">
              Back to Songs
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
          <div className="grid md:grid-cols-3 gap-8">
            {/* Song Image */}
            <div>
              <div className="aspect-square rounded-lg overflow-hidden mb-6 bg-gray-800 card-shadow flex items-center justify-center">
                <img
                  src={song.coverImage}
                  alt={song.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <button
                onClick={() => setPlaying(!playing)}
                className="w-full bg-primary hover:bg-red-600 text-white py-3 rounded-lg font-semibold transition flex items-center justify-center gap-2"
              >
                {playing ? '⏸ Pause' : '▶ Play'}
              </button>
            </div>

            {/* Song Details */}
            <div className="md:col-span-2">
              <h1 className="text-4xl font-bold mb-2">{song.title}</h1>
              <p className="text-xl text-gray-400 mb-6">by {song.artist}</p>

              {playing && (
                <div className="bg-gray-800 rounded-lg p-4 mb-6 card-shadow">
                  <audio
                    autoPlay
                    controls
                    src={song.audioUrl}
                    className="w-full"
                  />
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-6 mb-8">
                <div>
                  <p className="text-gray-400 mb-2">Album</p>
                  <p className="text-lg font-semibold">{song.album}</p>
                </div>
                <div>
                  <p className="text-gray-400 mb-2">Genre</p>
                  <p className="text-lg font-semibold">{song.genre}</p>
                </div>
                <div>
                  <p className="text-gray-400 mb-2">Duration</p>
                  <p className="text-lg font-semibold">
                    {Math.floor(song.duration / 60)}:{(song.duration % 60).toString().padStart(2, '0')}
                  </p>
                </div>
                <div>
                  <p className="text-gray-400 mb-2">Release Date</p>
                  <p className="text-lg font-semibold">
                    {new Date(song.releaseDate).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {song.isPremium && (
                <div className="bg-primary/20 border border-primary/50 rounded-lg p-4 text-primary">
                  This is premium content. Subscribe to listen without limits.
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

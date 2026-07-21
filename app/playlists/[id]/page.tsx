'use client';

import { useEffect, useState } from 'react';
import Navigation from '@/components/Navigation';
import Link from 'next/link';
import axios from 'axios';

export default function PlaylistDetailsPage({ params }: { params: { id: string } }) {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(false);
  }, []);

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

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-dark">
        <div className="container-custom py-12">
          {/* Playlist Header */}
          <div className="bg-gradient-to-r from-primary/20 to-secondary/20 rounded-lg p-12 mb-12 glass-effect">
            <div className="flex items-end gap-8">
              <div className="w-48 h-48 rounded-lg bg-gray-700 flex items-center justify-center text-6xl">
                📋
              </div>
              <div className="flex-1">
                <p className="text-gray-400 mb-2">Playlist</p>
                <h1 className="text-5xl font-bold gradient-text mb-4">My Playlist</h1>
                <p className="text-gray-400">0 songs • Created recently</p>
              </div>
            </div>
          </div>

          {/* Playlist Content */}
          <div className="bg-gray-800 rounded-lg overflow-hidden card-shadow">
            <div className="p-6">
              <p className="text-gray-400 text-center py-8">
                Playlist details and content management coming soon.
              </p>
            </div>
          </div>

          {/* Back Link */}
          <div className="mt-8">
            <Link href="/playlists" className="text-primary hover:text-red-500">
              ← Back to Playlists
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}

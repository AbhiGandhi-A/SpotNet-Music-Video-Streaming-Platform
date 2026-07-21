'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navigation from '@/components/Navigation';
import Link from 'next/link';
import axios from 'axios';

export default function PlaylistsPage() {
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newPlaylist, setNewPlaylist] = useState({ name: '', description: '' });
  const router = useRouter();

  useEffect(() => {
    fetchPlaylists();
  }, []);

  const fetchPlaylists = async () => {
    try {
      const res = await axios.get('/api/user/playlists');
      setPlaylists(res.data.playlists);
    } catch (error) {
      router.push('/login');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      await axios.post('/api/user/playlists', newPlaylist);
      setNewPlaylist({ name: '', description: '' });
      setShowCreate(false);
      fetchPlaylists();
    } catch (error) {
      console.error('Failed to create playlist:', error);
    }
  };

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-dark">
        <div className="container-custom py-12">
          <div className="flex justify-between items-center mb-8">
            <h1 className="text-4xl font-bold gradient-text">My Playlists</h1>
            <button
              onClick={() => setShowCreate(!showCreate)}
              className="bg-primary hover:bg-red-600 text-white px-6 py-2 rounded transition"
            >
              {showCreate ? 'Cancel' : 'Create Playlist'}
            </button>
          </div>

          {/* Create Playlist Form */}
          {showCreate && (
            <div className="bg-gray-800 rounded-lg p-8 mb-8 card-shadow">
              <h2 className="text-2xl font-bold mb-6">Create New Playlist</h2>
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Playlist Name</label>
                  <input
                    type="text"
                    value={newPlaylist.name}
                    onChange={(e) => setNewPlaylist({ ...newPlaylist, name: e.target.value })}
                    required
                    placeholder="My Awesome Playlist"
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Description</label>
                  <textarea
                    value={newPlaylist.description}
                    onChange={(e) =>
                      setNewPlaylist({ ...newPlaylist, description: e.target.value })
                    }
                    placeholder="Add a description..."
                    rows={3}
                    className="w-full"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-primary hover:bg-red-600 text-white px-6 py-2 rounded transition"
                >
                  Create
                </button>
              </form>
            </div>
          )}

          {/* Playlists Grid */}
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin">Loading...</div>
            </div>
          ) : playlists.length > 0 ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {playlists.map((playlist: any) => (
                <Link
                  key={playlist.id}
                  href={`/playlists/${playlist.id}`}
                  className="group cursor-pointer"
                >
                  <div className="bg-gradient-to-br from-primary/20 to-secondary/20 rounded-lg p-8 aspect-square mb-4 flex items-center justify-center hover-scale">
                    <div className="text-center">
                      <div className="text-5xl mb-2">📋</div>
                      <p className="text-sm text-gray-400">Playlist</p>
                    </div>
                  </div>
                  <h3 className="font-semibold group-hover:text-primary transition line-clamp-2">
                    {playlist.name}
                  </h3>
                  {playlist.description && (
                    <p className="text-gray-400 text-sm line-clamp-2">{playlist.description}</p>
                  )}
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-gray-400 text-lg mb-4">No playlists yet</p>
              <button
                onClick={() => setShowCreate(true)}
                className="bg-primary hover:bg-red-600 text-white px-6 py-2 rounded transition"
              >
                Create Your First Playlist
              </button>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

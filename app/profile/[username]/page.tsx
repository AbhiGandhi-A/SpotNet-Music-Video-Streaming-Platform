'use client';

import { useEffect, useState } from 'react';
import Navigation from '@/components/Navigation';
import Link from 'next/link';
import axios from 'axios';

export default function ProfilePage({ params }: { params: { username: string } }) {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await axios.get(`/api/user/profile/${params.username}`);
        setProfile(res.data);
      } catch (error) {
        console.error('Failed to fetch profile:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [params.username]);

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

  if (!profile) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-3xl font-bold mb-4">User Not Found</h1>
            <Link href="/dashboard" className="text-primary hover:text-red-500">
              Back to Dashboard
            </Link>
          </div>
        </div>
      </>
    );
  }

  const { user, playlists } = profile;

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-dark">
        <div className="container-custom py-12">
          {/* Profile Header */}
          <div className="bg-gradient-to-r from-primary/20 to-secondary/20 rounded-lg p-12 mb-12 glass-effect">
            <div className="flex items-center gap-8">
              <div className="w-32 h-32 rounded-full bg-gray-700 overflow-hidden flex items-center justify-center text-5xl">
                <img
                  src={user.profilePic}
                  alt={user.username}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1">
                <h1 className="text-4xl font-bold gradient-text mb-2">{user.fullName}</h1>
                <p className="text-xl text-gray-300 mb-4">@{user.username}</p>
                <p className="text-gray-400">Joined {new Date(user.createdAt).toLocaleDateString()}</p>
              </div>
            </div>
          </div>

          {/* Public Playlists */}
          {playlists && playlists.length > 0 && (
            <div className="mb-12">
              <h2 className="text-3xl font-bold mb-8">Public Playlists</h2>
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
                      </div>
                    </div>
                    <h3 className="font-semibold group-hover:text-primary transition">
                      {playlist.name}
                    </h3>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Empty State */}
          {(!playlists || playlists.length === 0) && (
            <div className="text-center py-12">
              <p className="text-gray-400 text-lg">No public playlists</p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

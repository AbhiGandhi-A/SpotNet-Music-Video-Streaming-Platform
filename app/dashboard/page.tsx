'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navigation from '@/components/Navigation';
import Link from 'next/link';

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        } else {
          router.push('/login');
        }
      } catch (error) {
        router.push('/login');
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [router]);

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
          <div className="mb-12">
            <h1 className="text-4xl font-bold gradient-text mb-2">Welcome, {user?.username}!</h1>
            <p className="text-gray-400">Manage your account and explore content</p>
          </div>

          {/* Quick Links */}
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            <Link
              href="/movies"
              className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 card-shadow transition"
            >
              <div className="text-4xl mb-3">🎬</div>
              <h3 className="font-semibold mb-1">Browse Movies</h3>
              <p className="text-gray-400 text-sm">Watch thousands of movies</p>
            </Link>

            <Link
              href="/songs"
              className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 card-shadow transition"
            >
              <div className="text-4xl mb-3">🎵</div>
              <h3 className="font-semibold mb-1">Browse Music</h3>
              <p className="text-gray-400 text-sm">Listen to your favorite songs</p>
            </Link>

            <Link
              href="/playlists"
              className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 card-shadow transition"
            >
              <div className="text-4xl mb-3">📋</div>
              <h3 className="font-semibold mb-1">My Playlists</h3>
              <p className="text-gray-400 text-sm">Manage your collections</p>
            </Link>

            <Link
              href={`/profile/${user?.username}`}
              className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 card-shadow transition"
            >
              <div className="text-4xl mb-3">👤</div>
              <h3 className="font-semibold mb-1">My Profile</h3>
              <p className="text-gray-400 text-sm">View your profile</p>
            </Link>

            <Link
              href="/chat"
              className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 card-shadow transition"
            >
              <div className="text-4xl mb-3">💬</div>
              <h3 className="font-semibold mb-1">Chat</h3>
              <p className="text-gray-400 text-sm">Connect with friends</p>
            </Link>

            <Link
              href="/subscription"
              className="bg-gradient-to-br from-primary/20 to-secondary/20 hover:from-primary/30 hover:to-secondary/30 rounded-lg p-6 card-shadow transition"
            >
              <div className="text-4xl mb-3">⭐</div>
              <h3 className="font-semibold mb-1">Premium</h3>
              <p className="text-gray-400 text-sm">
                {user?.subscriptionStatus === 'premium' ? 'Active' : 'Get Premium'}
              </p>
            </Link>

            {user?.isAdmin && (
              <Link
                href="/admin"
                className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 card-shadow transition"
              >
                <div className="text-4xl mb-3">⚙️</div>
                <h3 className="font-semibold mb-1">Admin Panel</h3>
                <p className="text-gray-400 text-sm">Manage content</p>
              </Link>
            )}
          </div>

          {/* User Info Card */}
          <div className="bg-gray-800 rounded-lg p-8 card-shadow">
            <h2 className="text-2xl font-bold mb-6">Account Information</h2>
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <p className="text-gray-400 text-sm">Email</p>
                <p className="text-lg font-medium">{user?.email}</p>
              </div>
              <div>
                <p className="text-gray-400 text-sm">Username</p>
                <p className="text-lg font-medium">@{user?.username}</p>
              </div>
              <div>
                <p className="text-gray-400 text-sm">Full Name</p>
                <p className="text-lg font-medium">{user?.fullName}</p>
              </div>
              <div>
                <p className="text-gray-400 text-sm">Subscription Status</p>
                <p className="text-lg font-medium capitalize">{user?.subscriptionStatus}</p>
              </div>
            </div>
            <Link
              href="/edit-profile"
              className="mt-6 bg-primary hover:bg-red-600 text-white px-6 py-2 rounded inline-block transition"
            >
              Edit Profile
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}

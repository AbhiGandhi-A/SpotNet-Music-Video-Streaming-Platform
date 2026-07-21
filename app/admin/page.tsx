'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navigation from '@/components/Navigation';
import Link from 'next/link';
import axios from 'axios';

export default function AdminPage() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const res = await axios.get('/api/admin/check');
        if (res.data.isAdmin) {
          setIsAdmin(true);
        } else {
          router.push('/dashboard');
        }
      } catch (error) {
        router.push('/dashboard');
      } finally {
        setLoading(false);
      }
    };

    checkAdmin();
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

  if (!isAdmin) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-3xl font-bold mb-4">Access Denied</h1>
            <p className="text-gray-400 mb-6">You don&apos;t have admin access</p>
            <Link href="/dashboard" className="text-primary hover:text-red-500">
              Back to Dashboard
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
          <h1 className="text-4xl font-bold gradient-text mb-8">Admin Dashboard</h1>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <Link
              href="/admin/add-movie"
              className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 card-shadow transition"
            >
              <div className="text-4xl mb-3">🎬</div>
              <h3 className="font-semibold mb-1">Add Movie</h3>
              <p className="text-gray-400 text-sm">Add new movie to the platform</p>
            </Link>

            <Link
              href="/admin/add-song"
              className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 card-shadow transition"
            >
              <div className="text-4xl mb-3">🎵</div>
              <h3 className="font-semibold mb-1">Add Song</h3>
              <p className="text-gray-400 text-sm">Add new song to the platform</p>
            </Link>

            <Link
              href="/admin/users"
              className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 card-shadow transition"
            >
              <div className="text-4xl mb-3">👥</div>
              <h3 className="font-semibold mb-1">Manage Users</h3>
              <p className="text-gray-400 text-sm">View and manage users</p>
            </Link>

            <Link
              href="/admin/categories"
              className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 card-shadow transition"
            >
              <div className="text-4xl mb-3">📂</div>
              <h3 className="font-semibold mb-1">Categories</h3>
              <p className="text-gray-400 text-sm">Manage content categories</p>
            </Link>

            <Link
              href="/admin/carousel"
              className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 card-shadow transition"
            >
              <div className="text-4xl mb-3">🖼️</div>
              <h3 className="font-semibold mb-1">Carousel</h3>
              <p className="text-gray-400 text-sm">Manage carousel images</p>
            </Link>

            <Link
              href="/admin/live-movie"
              className="bg-gray-800 hover:bg-gray-700 rounded-lg p-6 card-shadow transition"
            >
              <div className="text-4xl mb-3">📺</div>
              <h3 className="font-semibold mb-1">Live Movie</h3>
              <p className="text-gray-400 text-sm">Manage live streaming</p>
            </Link>
          </div>

          {/* Stats */}
          <div className="mt-12 grid md:grid-cols-3 gap-6">
            <div className="bg-gray-800 rounded-lg p-6 card-shadow">
              <p className="text-gray-400 text-sm">Total Movies</p>
              <p className="text-3xl font-bold mt-2">0</p>
            </div>
            <div className="bg-gray-800 rounded-lg p-6 card-shadow">
              <p className="text-gray-400 text-sm">Total Songs</p>
              <p className="text-3xl font-bold mt-2">0</p>
            </div>
            <div className="bg-gray-800 rounded-lg p-6 card-shadow">
              <p className="text-gray-400 text-sm">Total Users</p>
              <p className="text-3xl font-bold mt-2">0</p>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import axios from 'axios';

export default function Navigation() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await axios.get('/api/auth/me');
        setUser(res.data.user);
      } catch (error) {
        // User not authenticated
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, []);

  const handleLogout = async () => {
    try {
      await axios.post('/api/auth/logout');
      setUser(null);
      router.push('/');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  return (
    <nav className="bg-dark border-b border-gray-800 sticky top-0 z-50">
      <div className="container-custom">
        <div className="flex items-center justify-between h-16">
          <Link href="/" className="text-2xl font-bold gradient-text">
            SpotNet
          </Link>

          <div className="flex items-center gap-8">
            {user ? (
              <>
                <Link href="/dashboard" className="hover:text-primary transition">
                  Dashboard
                </Link>
                <Link href="/movies" className="hover:text-primary transition">
                  Movies
                </Link>
                <Link href="/songs" className="hover:text-primary transition">
                  Music
                </Link>
                <Link href={`/profile/${user.username}`} className="hover:text-primary transition">
                  Profile
                </Link>
                <button
                  onClick={handleLogout}
                  className="bg-primary hover:bg-red-600 text-white px-4 py-2 rounded transition"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="hover:text-primary transition">
                  Login
                </Link>
                <Link
                  href="/register"
                  className="bg-primary hover:bg-red-600 text-white px-4 py-2 rounded transition"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

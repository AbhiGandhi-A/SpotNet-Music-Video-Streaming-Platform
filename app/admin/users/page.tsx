'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navigation from '@/components/Navigation';
import axios from 'axios';

export default function AdminUsersPage() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const res = await axios.get('/api/admin/check');
        if (!res.data.isAdmin) {
          router.push('/admin');
        } else {
          setIsAdmin(true);
        }
      } catch (error) {
        router.push('/admin');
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
    return null;
  }

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-dark">
        <div className="container-custom py-12">
          <h1 className="text-4xl font-bold gradient-text mb-8">Manage Users</h1>

          <div className="bg-gray-800 rounded-lg p-8 card-shadow">
            <p className="text-gray-400 text-center py-8">
              User management feature coming soon. Integrate user listing and management.
            </p>
          </div>
        </div>
      </main>
    </>
  );
}

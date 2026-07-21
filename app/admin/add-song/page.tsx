'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Navigation from '@/components/Navigation';
import axios from 'axios';

export default function AddSongPage() {
  const [formData, setFormData] = useState({
    title: '',
    artist: '',
    album: '',
    coverImage: '',
    audioUrl: '',
    duration: '',
    genre: 'pop',
    isPremium: false,
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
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
      }
    };

    checkAdmin();
  }, [router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target as any;

    if (type === 'checkbox') {
      setFormData({
        ...formData,
        [name]: (e.target as HTMLInputElement).checked,
      });
    } else {
      setFormData({
        ...formData,
        [name]: value,
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      await axios.post('/api/admin/songs/add', formData);
      setMessage('Song added successfully!');
      setFormData({
        title: '',
        artist: '',
        album: '',
        coverImage: '',
        audioUrl: '',
        duration: '',
        genre: 'pop',
        isPremium: false,
      });
      setTimeout(() => {
        router.push('/admin');
      }, 2000);
    } catch (error: any) {
      setMessage(error.response?.data?.error || 'Failed to add song');
    } finally {
      setLoading(false);
    }
  };

  if (!isAdmin) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin">Verifying...</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-dark">
        <div className="container-custom py-12 max-w-2xl">
          <h1 className="text-4xl font-bold gradient-text mb-8">Add New Song</h1>

          {message && (
            <div
              className={`p-4 rounded mb-8 ${
                message.includes('successfully')
                  ? 'bg-green-500/10 border border-green-500/50 text-green-400'
                  : 'bg-red-500/10 border border-red-500/50 text-red-400'
              }`}
            >
              {message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6 bg-gray-800 rounded-lg p-8 card-shadow">
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Song Title *</label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  required
                  placeholder="Enter song title"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Artist *</label>
                <input
                  type="text"
                  name="artist"
                  value={formData.artist}
                  onChange={handleChange}
                  required
                  placeholder="Enter artist name"
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Album</label>
                <input
                  type="text"
                  name="album"
                  value={formData.album}
                  onChange={handleChange}
                  placeholder="Enter album name"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Genre</label>
                <select name="genre" value={formData.genre} onChange={handleChange} className="w-full">
                  <option value="pop">Pop</option>
                  <option value="rock">Rock</option>
                  <option value="hip-hop">Hip Hop</option>
                  <option value="jazz">Jazz</option>
                  <option value="classical">Classical</option>
                  <option value="electronic">Electronic</option>
                </select>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Cover Image URL</label>
                <input
                  type="url"
                  name="coverImage"
                  value={formData.coverImage}
                  onChange={handleChange}
                  placeholder="https://example.com/cover.jpg"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Audio URL *</label>
                <input
                  type="url"
                  name="audioUrl"
                  value={formData.audioUrl}
                  onChange={handleChange}
                  required
                  placeholder="https://example.com/audio.mp3"
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Duration (seconds)</label>
                <input
                  type="number"
                  name="duration"
                  value={formData.duration}
                  onChange={handleChange}
                  placeholder="180"
                  className="w-full"
                />
              </div>

              <div className="flex items-end">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    name="isPremium"
                    checked={formData.isPremium}
                    onChange={handleChange}
                  />
                  <span className="text-sm font-medium">Premium Content</span>
                </label>
              </div>
            </div>

            <div className="flex gap-4">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-primary hover:bg-red-600 disabled:bg-gray-600 text-white py-2 rounded transition font-semibold"
              >
                {loading ? 'Adding...' : 'Add Song'}
              </button>
              <button
                type="button"
                onClick={() => router.back()}
                className="border border-gray-600 hover:border-gray-500 text-white px-6 py-2 rounded transition"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </main>
    </>
  );
}

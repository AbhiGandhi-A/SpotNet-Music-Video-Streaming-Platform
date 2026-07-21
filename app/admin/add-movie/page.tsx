'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Navigation from '@/components/Navigation';
import axios from 'axios';

export default function AddMoviePage() {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    thumbnail: '',
    videoUrl: '',
    duration: '',
    category: 'action',
    language: 'English',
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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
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
      await axios.post('/api/admin/movies/add', formData);
      setMessage('Movie added successfully!');
      setFormData({
        title: '',
        description: '',
        thumbnail: '',
        videoUrl: '',
        duration: '',
        category: 'action',
        language: 'English',
        isPremium: false,
      });
      setTimeout(() => {
        router.push('/admin');
      }, 2000);
    } catch (error: any) {
      setMessage(error.response?.data?.error || 'Failed to add movie');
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
          <h1 className="text-4xl font-bold gradient-text mb-8">Add New Movie</h1>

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
            <div>
              <label className="block text-sm font-medium mb-2">Movie Title *</label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                required
                placeholder="Enter movie title"
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Enter movie description"
                rows={4}
                className="w-full"
              />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Thumbnail URL</label>
                <input
                  type="url"
                  name="thumbnail"
                  value={formData.thumbnail}
                  onChange={handleChange}
                  placeholder="https://example.com/image.jpg"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Video URL *</label>
                <input
                  type="url"
                  name="videoUrl"
                  value={formData.videoUrl}
                  onChange={handleChange}
                  required
                  placeholder="https://example.com/video.mp4"
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Duration (minutes)</label>
                <input
                  type="number"
                  name="duration"
                  value={formData.duration}
                  onChange={handleChange}
                  placeholder="120"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Category</label>
                <select name="category" value={formData.category} onChange={handleChange} className="w-full">
                  <option value="action">Action</option>
                  <option value="comedy">Comedy</option>
                  <option value="drama">Drama</option>
                  <option value="horror">Horror</option>
                  <option value="romance">Romance</option>
                  <option value="sci-fi">Sci-Fi</option>
                  <option value="thriller">Thriller</option>
                </select>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Language</label>
                <input
                  type="text"
                  name="language"
                  value={formData.language}
                  onChange={handleChange}
                  placeholder="English"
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
                {loading ? 'Adding...' : 'Add Movie'}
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

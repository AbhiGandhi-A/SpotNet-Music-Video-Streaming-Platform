'use client';

import { useEffect, useState } from 'react';
import Navigation from '@/components/Navigation';
import Link from 'next/link';
import useSWR from 'swr';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function SongsPage() {
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState('');
  const [page, setPage] = useState(1);

  const { data, error, isLoading } = useSWR(
    `/api/content/songs?page=${page}&limit=20${genre ? `&genre=${genre}` : ''}${
      search ? `&search=${search}` : ''
    }`,
    fetcher
  );

  const songs = data?.songs || [];
  const pagination = data?.pagination;

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-dark">
        <div className="container-custom py-12">
          <h1 className="text-4xl font-bold gradient-text mb-8">Music</h1>

          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-4 mb-8">
            <input
              type="text"
              placeholder="Search songs, artists, albums..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="flex-1"
            />
            <select
              value={genre}
              onChange={(e) => {
                setGenre(e.target.value);
                setPage(1);
              }}
              className="md:w-48"
            >
              <option value="">All Genres</option>
              <option value="pop">Pop</option>
              <option value="rock">Rock</option>
              <option value="hip-hop">Hip Hop</option>
              <option value="jazz">Jazz</option>
              <option value="classical">Classical</option>
              <option value="electronic">Electronic</option>
            </select>
          </div>

          {/* Songs Table */}
          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin">Loading...</div>
            </div>
          ) : songs.length > 0 ? (
            <>
              <div className="bg-gray-800/50 rounded-lg overflow-hidden mb-12">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-700">
                      <th className="px-6 py-4 text-left text-sm font-semibold">Title</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold">Artist</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold">Album</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold">Duration</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold">Genre</th>
                    </tr>
                  </thead>
                  <tbody>
                    {songs.map((song: any) => (
                      <tr
                        key={song.id}
                        className="border-b border-gray-700 hover:bg-gray-700/50 transition cursor-pointer"
                      >
                        <td className="px-6 py-4">
                          <Link
                            href={`/songs/${song.id}`}
                            className="hover:text-primary transition font-medium"
                          >
                            {song.title}
                          </Link>
                        </td>
                        <td className="px-6 py-4 text-gray-400">{song.artist}</td>
                        <td className="px-6 py-4 text-gray-400">{song.album}</td>
                        <td className="px-6 py-4 text-gray-400">
                          {Math.floor(song.duration / 60)}:{(song.duration % 60).toString().padStart(2, '0')}
                        </td>
                        <td className="px-6 py-4">
                          <span className="px-2 py-1 bg-gray-700 rounded text-xs">{song.genre}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination && pagination.pages > 1 && (
                <div className="flex justify-center items-center gap-2">
                  <button
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page === 1}
                    className="px-4 py-2 bg-gray-800 disabled:opacity-50 rounded"
                  >
                    Previous
                  </button>
                  <span className="px-4 py-2">
                    Page {page} of {pagination.pages}
                  </span>
                  <button
                    onClick={() => setPage(Math.min(pagination.pages, page + 1))}
                    disabled={page === pagination.pages}
                    className="px-4 py-2 bg-gray-800 disabled:opacity-50 rounded"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-12">
              <p className="text-gray-400 text-lg">No songs found</p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

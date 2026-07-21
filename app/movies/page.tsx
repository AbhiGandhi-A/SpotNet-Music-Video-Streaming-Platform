'use client';

import { useEffect, useState } from 'react';
import Navigation from '@/components/Navigation';
import Link from 'next/link';
import useSWR from 'swr';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function MoviesPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  const { data, error, isLoading } = useSWR(
    `/api/content/movies?page=${page}&limit=12${category ? `&category=${category}` : ''}${
      search ? `&search=${search}` : ''
    }`,
    fetcher
  );

  const movies = data?.movies || [];
  const pagination = data?.pagination;

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-dark">
        <div className="container-custom py-12">
          <h1 className="text-4xl font-bold gradient-text mb-8">Movies</h1>

          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-4 mb-8">
            <input
              type="text"
              placeholder="Search movies..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="flex-1"
            />
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="md:w-48"
            >
              <option value="">All Categories</option>
              <option value="action">Action</option>
              <option value="comedy">Comedy</option>
              <option value="drama">Drama</option>
              <option value="horror">Horror</option>
              <option value="romance">Romance</option>
            </select>
          </div>

          {/* Movies Grid */}
          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin">Loading...</div>
            </div>
          ) : movies.length > 0 ? (
            <>
              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
                {movies.map((movie: any) => (
                  <Link
                    key={movie.id}
                    href={`/movies/${movie.id}`}
                    className="group cursor-pointer"
                  >
                    <div className="relative overflow-hidden rounded-lg bg-gray-800 aspect-video mb-3 hover-scale">
                      <img
                        src={movie.thumbnail}
                        alt={movie.title}
                        className="w-full h-full object-cover"
                      />
                      {movie.isPremium && (
                        <div className="absolute top-2 right-2 bg-primary px-2 py-1 rounded text-xs font-semibold">
                          PREMIUM
                        </div>
                      )}
                    </div>
                    <h3 className="font-semibold group-hover:text-primary transition line-clamp-2">
                      {movie.title}
                    </h3>
                    <p className="text-gray-400 text-sm">
                      {Math.floor(movie.duration / 60)}h {movie.duration % 60}m
                    </p>
                  </Link>
                ))}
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
              <p className="text-gray-400 text-lg">No movies found</p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

'use client';

import Link from 'next/link';
import { useState } from 'react';

export function MovieActions({ movieId, title }) {
  const [isPlaying, setIsPlaying] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setIsPlaying(true)}
          className="rounded-md bg-primary px-5 py-2 font-medium text-primary-foreground hover:opacity-90"
        >
          Play
        </button>
        <a
          href={`/api/movie/${movieId}/download`}
          className="rounded-md border border-border bg-card px-5 py-2 font-medium text-card-foreground hover:bg-muted"
        >
          Download
        </a>
        <Link
          href="/dashboard"
          className="rounded-md border border-border px-5 py-2 font-medium hover:bg-muted"
        >
          Back to Dashboard
        </Link>
      </div>

      {isPlaying && (
        <video
          src={`/api/movie/${movieId}/play`}
          controls
          autoPlay
          className="w-full rounded-lg bg-black"
          aria-label={`${title} player`}
        >
          Your browser does not support the video element.
        </video>
      )}
    </div>
  );
}

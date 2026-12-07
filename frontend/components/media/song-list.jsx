'use client';

import { useState } from 'react';
import Link from 'next/link';

export function SongList({ songs }) {
  const [activeSongId, setActiveSongId] = useState(null);

  return (
    <section aria-labelledby="songs-heading" className="flex flex-col gap-3">
      <h2 id="songs-heading" className="text-xl font-semibold">
        Songs
      </h2>

      {songs.length === 0 && <p>No songs available.</p>}

      <ul className="flex flex-col gap-3">
        {songs.map((song) => (
          <li key={song.id} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 text-card-foreground">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link href={`/song/${song.id}`} className="font-medium underline underline-offset-4">{song.name}</Link>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSongId(song.id)}
                  className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
                >
                  Play
                </button>
                <a
                  href={`/api/song/${song.id}/download`}
                  className="rounded-md border border-border px-4 py-1.5 text-sm font-medium hover:bg-muted"
                >
                  Download
                </a>
              </div>
            </div>

            {activeSongId === song.id && (
              <audio
                src={`/api/song/${song.id}/play`}
                controls
                autoPlay
                className="w-full"
                aria-label={`${song.name} player`}
              >
                Your browser does not support the audio element.
              </audio>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

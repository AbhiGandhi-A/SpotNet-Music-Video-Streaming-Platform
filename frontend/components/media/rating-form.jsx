'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

const STAR_VALUES = [1, 2, 3, 4, 5];

export function RatingForm({ movieId }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!rating) {
      setError('Please select a rating.');
      return;
    }

    setIsSaving(true);
    setError('');
    const response = await fetch(`/api/movie/${movieId}/rate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating }),
    });
    setIsSaving(false);

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error || 'Could not save your rating.');
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <fieldset className="flex gap-1">
        <legend className="mb-2 text-sm text-muted-foreground">Add a rating</legend>
        {STAR_VALUES.map((star) => (
          <label key={star} className="cursor-pointer text-3xl leading-none">
            <input
              type="radio"
              name="rating"
              value={star}
              checked={rating === star}
              onChange={() => setRating(star)}
              className="sr-only"
            />
            <span aria-hidden="true" className={star <= rating ? 'text-primary' : 'text-muted-foreground'}>
              &#9733;
            </span>
            <span className="sr-only">{star} {star === 1 ? 'star' : 'stars'}</span>
          </label>
        ))}
      </fieldset>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isSaving}
        className="w-fit rounded-md bg-primary px-5 py-2 font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
      >
        {isSaving ? 'Saving...' : 'Submit Rating'}
      </button>
    </form>
  );
}

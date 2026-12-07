'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

const MAX_COMMENT_LENGTH = 1000;

export function CommentForm({ movieId }) {
  const router = useRouter();
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const text = comment.trim();
    if (!text) {
      setError('Please write a comment first.');
      return;
    }

    setIsSaving(true);
    setError('');
    const response = await fetch(`/api/movie/${movieId}/comment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ comment: text }),
    });
    setIsSaving(false);

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error || 'Could not post your comment.');
      return;
    }
    setComment('');
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">Add a comment</h2>
      <label htmlFor="comment-text" className="sr-only">
        Your comment
      </label>
      <textarea
        id="comment-text"
        name="comment"
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        maxLength={MAX_COMMENT_LENGTH}
        placeholder="Write your comment here"
        rows={4}
        required
        className="w-full rounded-md border border-input bg-background p-3 text-foreground placeholder:text-muted-foreground"
      />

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
        {isSaving ? 'Posting...' : 'Submit Comment'}
      </button>
    </form>
  );
}

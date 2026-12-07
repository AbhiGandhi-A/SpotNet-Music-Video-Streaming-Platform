'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: formData.get('username'),
          password: formData.get('password'),
        }),
        signal: AbortSignal.timeout(15000),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.error || 'Login failed. Please try again.');
        return;
      }

      if (typeof data.redirectTo === 'string') {
        router.replace(data.redirectTo);
      } else {
        setError('The login service returned an unexpected response. Please try again.');
      }
    } catch (requestError) {
      setError(
        requestError?.name === 'TimeoutError'
          ? 'Login request timed out. Please try again.'
          : 'Unable to reach the login service. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="auth-form">
        <label>
          Username
          <input type="text" name="username" placeholder="Username" autoComplete="username" required />
        </label>
        <label>
          Password
          <input type="password" name="password" placeholder="Password" autoComplete="current-password" required />
        </label>
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Logging in...' : 'Login'}
        </button>
      </form>
      {error ? (
        <p className="form-message" data-tone="error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="auth-links">
        {"Don't have an account? "}
        <Link href="/register">Register here</Link>.
      </p>
    </>
  );
}

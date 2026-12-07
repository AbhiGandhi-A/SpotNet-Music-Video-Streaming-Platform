'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('registered') === '1') {
      setNotice('Registration successful! Please log in.');
    }
  }, []);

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
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.error || 'Login failed. Please try again.');
        return;
      }
      router.replace(data.redirectTo);
    } catch {
      setError('Login is temporarily unavailable. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      {notice ? <p className="form-message" data-tone="success" role="status">{notice}</p> : null}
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

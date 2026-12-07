'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/register', { method: 'POST', body: formData });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.error || 'Registration failed. Please try again.');
        return;
      }
      router.replace(data.redirectTo || '/login?registered=1');
    } catch {
      setError('Registration is temporarily unavailable. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="auth-form" encType="multipart/form-data">
        <label>
          Full name
          <input type="text" name="name" placeholder="Name" autoComplete="name" required />
        </label>
        <label>
          Username
          <input type="text" name="username" placeholder="Username" autoComplete="username" required />
        </label>
        <label>
          Password
          <input type="password" name="password" placeholder="Password" autoComplete="new-password" required />
        </label>
        <label>
          Date of birth
          <input type="date" name="dob" required />
        </label>
        <label>
          Email
          <input type="email" name="email" placeholder="Email" autoComplete="email" required />
        </label>
        <label>
          Profile image
          <input type="file" name="profile_image" accept="image/png,image/jpeg,image/gif,image/webp" required />
        </label>
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Registering...' : 'Register'}
        </button>
      </form>
      {error ? (
        <p className="form-message" data-tone="error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="auth-links">
        Already have an account? <Link href="/login">Login here</Link>.
      </p>
    </>
  );
}

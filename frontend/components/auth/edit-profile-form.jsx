'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function EditProfileForm({ initialName, initialEmail, initialDob }) {
  const router = useRouter();
  const [message, setMessage] = useState({ text: '', tone: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setMessage({ text: '', tone: '' });
    setIsSubmitting(true);

    const response = await fetch('/api/profile', { method: 'PUT', body: formData });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      setMessage({ text: data.error || 'Profile could not be updated.', tone: 'error' });
      setIsSubmitting(false);
      return;
    }
    router.replace('/dashboard');
    router.refresh();
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="auth-form" encType="multipart/form-data">
        <label>
          Name
          <input type="text" name="name" defaultValue={initialName} required />
        </label>
        <label>
          Date of birth
          <input type="date" name="dob" defaultValue={initialDob} required />
        </label>
        <label>
          Email
          <input type="email" name="email" defaultValue={initialEmail} required />
        </label>
        <label>
          New profile image (optional)
          <input type="file" name="profile_image" accept="image/png,image/jpeg,image/gif,image/webp" />
        </label>
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save changes'}
        </button>
      </form>
      {message.text ? (
        <p className="form-message" data-tone={message.tone} role={message.tone === 'error' ? 'alert' : 'status'}>
          {message.text}
        </p>
      ) : null}
      <p className="auth-links">
        <Link href="/dashboard">Back to dashboard</Link>
      </p>
    </>
  );
}

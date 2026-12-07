'use client';

import { useState } from 'react';

export function NotificationsClient({ initialNotifications }) {
  const [notifications, setNotifications] = useState(initialNotifications);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function markRead(id) {
    setPending(true);
    setMessage('');
    try {
      const response = await fetch('/api/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(id ? { id } : { all: true }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not update notifications.');
      setNotifications((current) => current.map((notification) => !id || notification.id === id ? { ...notification, read: true } : notification));
    } catch (error) {
      setMessage(error.message);
    } finally {
      setPending(false);
    }
  }

  const unread = notifications.filter((notification) => !notification.read).length;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="m-0 text-muted-foreground">{unread} unread notifications</p><button type="button" className="border border-border bg-transparent text-foreground" disabled={!unread || pending} onClick={() => markRead(null)}>Mark all read</button></div>
      {message && <p role="status" className="rounded-md border border-border bg-card p-3">{message}</p>}
      {notifications.length ? <ul className="flex list-none flex-col gap-3 p-0">{notifications.map((notification) => <li key={notification.id} className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-border bg-card p-4" data-unread={!notification.read || undefined}><div className="flex flex-col gap-1"><p className="m-0">{notification.message}</p><p className="m-0 text-sm text-muted-foreground">{notification.notification_type?.replaceAll('_', ' ') || 'Update'}{notification.created_at ? ` · ${new Date(notification.created_at).toLocaleString()}` : ''}</p></div>{!notification.read && <button type="button" className="border border-border bg-transparent text-foreground" disabled={pending} onClick={() => markRead(notification.id)}>Mark read</button>}</li>)}</ul> : <p className="rounded-lg border border-border bg-card p-5 text-muted-foreground">You are all caught up.</p>}
    </div>
  );
}

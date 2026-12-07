import Link from 'next/link';
import { redirect } from 'next/navigation';
import { NotificationsClient } from '../../components/notifications-client';
import { getSession } from '../../lib/auth';
import { getDb } from '../../lib/db';

export const metadata = { title: 'Notifications | SpotNet' };

export default async function NotificationsPage() {
  const session = await getSession();
  if (!session) redirect('/login');
  let notifications = [];
  let unavailable = false;
  try {
    const db = await getDb();
    notifications = await db.collection('notifications').find({ user_id: session.user_id }, { projection: { _id: 0, id: 1, message: 1, notification_type: 1, related_id: 1, created_at: 1, read: 1 } }).sort({ created_at: -1 }).limit(100).toArray();
  } catch { unavailable = true; }
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-8 px-4 py-10 text-foreground">
      <header className="flex flex-col gap-3"><Link href="/dashboard" className="self-start text-sm text-muted-foreground underline underline-offset-4">Back to dashboard</Link><p className="m-0 text-sm uppercase tracking-widest text-muted-foreground">Activity</p><h1 className="m-0 text-left text-4xl font-semibold">Notifications</h1></header>
      {unavailable ? <p className="rounded-lg border border-border bg-card p-5" role="status">Notifications are unavailable. Check the database connection and try again.</p> : <NotificationsClient initialNotifications={notifications} />}
    </main>
  );
}

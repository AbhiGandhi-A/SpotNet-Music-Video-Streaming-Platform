import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ProfileSummary } from '../../components/dashboard/profile-summary';
import { getSession } from '../../lib/auth';
import { daysRemaining, findUserById, getActiveSubscription } from '../../lib/users';

export const metadata = { title: 'Dashboard | SpotNet' };

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect('/login');

  const user = await findUserById(session.user_id);
  if (!user) redirect('/login');

  const subscription = await getActiveSubscription(user.id);

  return (
    <main className="dashboard">
      <h1>Welcome, {user.name}</h1>
      <ProfileSummary
        name={user.name}
        username={user.username}
        email={user.email}
        subscriptionDays={subscription ? daysRemaining(subscription.end_date) : 0}
      />
      <nav className="dashboard-actions" aria-label="Account">
        <Link href="/movies_page">Movies</Link>
        <Link href="/songs_page">Songs</Link>
        <Link href="/playlists">Playlists</Link>
        <Link href="/friends">Friends</Link>
        <Link href="/search">Search</Link>
        <Link href="/notifications">Notifications</Link>
        <Link href="/watch-together">Watch Together</Link>
        <Link href={`/subscription_page/${encodeURIComponent(user.username)}`}>Subscription</Link>
        <Link href="/purchase_subscription">Browse plans</Link>
        {user.is_admin && <Link href="/admin">Admin dashboard</Link>}
        <Link href="/edit-profile">Edit profile</Link>
        <a href="/api/auth/logout">Log out</a>
      </nav>
    </main>
  );
}

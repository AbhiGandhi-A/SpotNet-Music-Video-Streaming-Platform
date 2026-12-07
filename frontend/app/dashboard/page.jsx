import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ProfileSummary } from '../../components/dashboard/profile-summary';
import { getSession } from '../../lib/auth';
import { findUserById } from '../../lib/users';

export const metadata = { title: 'Dashboard | SpotNet' };

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect('/login');

  const user = await findUserById(session.user_id);
  if (!user) redirect('/login');

  return (
    <main className="dashboard">
      <h1>Welcome, {user.name}</h1>
      <ProfileSummary
        name={user.name}
        username={user.username}
        email={user.email}
      />
      <nav className="dashboard-actions" aria-label="Account">
        <Link href="/movies_page">Movies</Link>
        <Link href="/songs_page">Songs</Link>
        <Link href="/playlists">Playlists</Link>
        <Link href="/friends">Friends</Link>
        <Link href="/search">Search</Link>
        <Link href="/notifications">Notifications</Link>
        <Link href="/watch-together">Watch Together</Link>
        {user.is_admin && <Link href="/admin">Admin dashboard</Link>}
        <Link href="/edit-profile">Edit profile</Link>
        <a href="/api/auth/logout">Log out</a>
      </nav>
    </main>
  );
}

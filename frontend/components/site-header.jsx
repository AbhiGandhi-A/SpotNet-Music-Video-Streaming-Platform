import Link from 'next/link';
import { getSession } from '../lib/auth';

export async function SiteHeader() {
  const session = await getSession();
  return (
    <header className="site-header">
      <Link href="/" className="site-brand" aria-label="SpotNet home">SpotNet<span>Stream together.</span></Link>
      <nav className="site-nav" aria-label="Main navigation">
        <Link href="/movies_page">Movies</Link>
        <Link href="/songs_page">Songs</Link>
        <Link href="/search">Search</Link>
        {session ? (
          <>
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/playlists">Playlists</Link>
            <Link href="/friends">Friends</Link>
            <Link href="/chats">Chats</Link>
            <Link href="/watch-together">Watch together</Link>
            <Link href="/live_movie_page">Live</Link>
            <Link href="/notifications">Notifications</Link>
            {session.is_admin && <Link href="/admin">Admin</Link>}
          </>
        ) : <Link href="/login">Sign in</Link>}
      </nav>
    </header>
  );
}

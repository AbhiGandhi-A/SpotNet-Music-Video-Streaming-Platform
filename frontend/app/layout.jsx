import { Geist, Geist_Mono } from 'next/font/google';
import { SiteHeader } from '../components/site-header';
import './globals.css';

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });

export const metadata = {
  title: 'SpotNet | Movies and Music',
  description: 'Stream movies and songs, build playlists, and watch together on SpotNet.',
};

export const viewport = { themeColor: '#0c1111' };

export default function RootLayout({ children }) {
  return <html lang="en" className={`bg-background ${geist.variable} ${geistMono.variable}`}><body className="font-sans"><SiteHeader />{children}</body></html>;
}

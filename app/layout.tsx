import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SpotNet - Music & Video Streaming',
  description: 'Stream your favorite movies and music on SpotNet',
  viewport: 'width=device-width, initial-scale=1',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-dark text-white">
        {children}
      </body>
    </html>
  );
}

import { Roboto, Roboto_Mono } from 'next/font/google';
import './globals.css';

const roboto = Roboto({ subsets: ['latin'], variable: '--font-roboto' });
const robotoMono = Roboto_Mono({ subsets: ['latin'], variable: '--font-roboto-mono' });

export const metadata = {
  title: 'SpotNet | Movies and Songs',
  description: 'Browse movies and songs on SpotNet.',
};

export const viewport = { themeColor: '#121212' };

export default function RootLayout({ children }) {
  return <html lang="en" className={`bg-background ${roboto.variable} ${robotoMono.variable}`}><body className="font-sans">{children}</body></html>;
}

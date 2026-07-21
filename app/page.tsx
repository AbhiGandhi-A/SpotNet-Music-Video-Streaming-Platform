'use client';

import Navigation from '@/components/Navigation';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function Home() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch('/api/auth/me');
        setIsLoggedIn(res.ok);
      } catch (error) {
        setIsLoggedIn(false);
      }
    };

    checkAuth();
  }, []);

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-gradient-to-b from-dark to-gray-900">
        {/* Hero Section */}
        <div className="container-custom py-20">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div className="text-white">
              <h1 className="text-6xl font-bold mb-4 gradient-text leading-tight">
                Stream Unlimited Music & Movies
              </h1>
              <p className="text-xl text-gray-300 mb-8">
                Your gateway to endless entertainment. Stream your favorite music and movies anytime, anywhere.
              </p>
              <div className="flex gap-4">
                {isLoggedIn ? (
                  <>
                    <Link
                      href="/dashboard"
                      className="bg-primary hover:bg-red-600 text-white px-8 py-3 rounded-lg font-semibold transition"
                    >
                      Go to Dashboard
                    </Link>
                    <Link
                      href="/movies"
                      className="border border-primary text-primary hover:bg-primary/10 px-8 py-3 rounded-lg font-semibold transition"
                    >
                      Browse Movies
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/register"
                      className="bg-primary hover:bg-red-600 text-white px-8 py-3 rounded-lg font-semibold transition"
                    >
                      Get Started
                    </Link>
                    <Link
                      href="/login"
                      className="border border-primary text-primary hover:bg-primary/10 px-8 py-3 rounded-lg font-semibold transition"
                    >
                      Sign In
                    </Link>
                  </>
                )}
              </div>
            </div>
            <div className="h-96 bg-gradient-to-br from-primary/20 to-secondary/20 rounded-lg glass-effect flex items-center justify-center">
              <div className="text-center">
                <div className="text-6xl mb-4">🎵</div>
                <p className="text-gray-300">Stream your favorites</p>
              </div>
            </div>
          </div>
        </div>

        {/* Features Section */}
        <div className="container-custom py-20">
          <h2 className="text-4xl font-bold text-center mb-12 gradient-text">Features</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: '🎬',
                title: 'Unlimited Movies',
                desc: 'Watch thousands of movies in HD quality',
              },
              {
                icon: '🎵',
                title: 'Music Library',
                desc: 'Access millions of songs from around the world',
              },
              {
                icon: '👥',
                title: 'Social Features',
                desc: 'Connect with friends and share your favorites',
              },
              {
                icon: '📱',
                title: 'Multi-Device',
                desc: 'Stream on your phone, tablet, or desktop',
              },
              {
                icon: '⭐',
                title: 'Personalized',
                desc: 'Get recommendations based on your taste',
              },
              {
                icon: '💬',
                title: 'Live Chat',
                desc: 'Watch together with friends in real-time',
              },
            ].map((feature, index) => (
              <div
                key={index}
                className="bg-gray-800/50 glass-effect p-8 rounded-lg text-center hover:scale-105 transition"
              >
                <div className="text-5xl mb-4">{feature.icon}</div>
                <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                <p className="text-gray-400">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* CTA Section */}
        <div className="container-custom py-20">
          <div className="bg-gradient-to-r from-primary to-secondary rounded-lg p-12 text-center">
            <h2 className="text-3xl font-bold text-dark mb-4">Ready to stream?</h2>
            <p className="text-dark mb-8 text-lg">Join millions of users enjoying unlimited entertainment</p>
            {!isLoggedIn && (
              <Link
                href="/register"
                className="bg-dark hover:bg-gray-800 text-white px-8 py-3 rounded-lg font-semibold transition inline-block"
              >
                Start Free Trial
              </Link>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="bg-dark border-t border-gray-800 mt-20">
          <div className="container-custom py-12">
            <div className="grid md:grid-cols-4 gap-8 mb-8">
              <div>
                <h3 className="text-lg font-bold gradient-text mb-4">SpotNet</h3>
                <p className="text-gray-400">Your premier streaming platform</p>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Product</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><Link href="/movies" className="hover:text-primary">Movies</Link></li>
                  <li><Link href="/songs" className="hover:text-primary">Music</Link></li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Company</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-primary">About</a></li>
                  <li><a href="#" className="hover:text-primary">Blog</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-4">Legal</h4>
                <ul className="space-y-2 text-gray-400">
                  <li><a href="#" className="hover:text-primary">Privacy</a></li>
                  <li><a href="#" className="hover:text-primary">Terms</a></li>
                </ul>
              </div>
            </div>
            <div className="border-t border-gray-800 pt-8 text-center text-gray-500">
              <p>&copy; 2024 SpotNet. All rights reserved.</p>
            </div>
          </div>
        </footer>
      </main>
    </>
  );
}

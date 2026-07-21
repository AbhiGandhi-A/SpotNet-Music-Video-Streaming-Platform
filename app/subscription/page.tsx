'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navigation from '@/components/Navigation';
import axios from 'axios';

export default function SubscriptionPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await axios.get('/api/auth/me');
        if (res.data.user) {
          setUser(res.data.user);
        } else {
          router.push('/login');
        }
      } catch (error) {
        router.push('/login');
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [router]);

  const handleSubscribe = async () => {
    setSubscribing(true);

    try {
      await axios.post('/api/user/subscription', {
        planType: 'premium',
      });

      // Simulate payment processing
      alert('Subscription activated successfully!');
      router.push('/dashboard');
    } catch (error: any) {
      alert(error.response?.data?.error || 'Subscription failed');
    } finally {
      setSubscribing(false);
    }
  };

  if (loading) {
    return (
      <>
        <Navigation />
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin">Loading...</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-dark">
        <div className="container-custom py-12">
          <div className="max-w-4xl mx-auto">
            <h1 className="text-4xl font-bold gradient-text mb-4">Upgrade to Premium</h1>
            <p className="text-gray-400 text-lg mb-12">
              Get unlimited access to all movies and music with premium features
            </p>

            <div className="grid md:grid-cols-2 gap-8">
              {/* Free Plan */}
              <div className="bg-gray-800 rounded-lg p-8 card-shadow">
                <h2 className="text-2xl font-bold mb-4">Free Plan</h2>
                <p className="text-3xl font-bold mb-6">$0<span className="text-lg text-gray-400">/month</span></p>
                <ul className="space-y-3 mb-8">
                  <li className="flex items-center gap-3">
                    <span className="text-primary">✓</span>
                    <span>Limited content access</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-primary">✓</span>
                    <span>Basic quality (720p)</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-primary">✓</span>
                    <span>One device</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-gray-600">✗</span>
                    <span className="text-gray-600">Ad-free experience</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-gray-600">✗</span>
                    <span className="text-gray-600">Offline downloads</span>
                  </li>
                </ul>
                <button
                  disabled
                  className="w-full bg-gray-700 text-gray-400 py-2 rounded"
                >
                  Current Plan
                </button>
              </div>

              {/* Premium Plan */}
              <div className="bg-gradient-to-br from-primary/20 to-secondary/20 border border-primary rounded-lg p-8 card-shadow relative">
                <div className="absolute top-4 right-4 bg-primary text-white px-3 py-1 rounded text-sm font-semibold">
                  RECOMMENDED
                </div>
                <h2 className="text-2xl font-bold mb-4">Premium Plan</h2>
                <p className="text-3xl font-bold mb-6">$9.99<span className="text-lg text-gray-400">/month</span></p>
                <ul className="space-y-3 mb-8">
                  <li className="flex items-center gap-3">
                    <span className="text-primary">✓</span>
                    <span>Unlimited access to all content</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-primary">✓</span>
                    <span>HD & 4K quality</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-primary">✓</span>
                    <span>Up to 4 devices</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-primary">✓</span>
                    <span>Ad-free experience</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-primary">✓</span>
                    <span>Offline downloads</span>
                  </li>
                </ul>
                {user?.subscriptionStatus === 'premium' ? (
                  <button disabled className="w-full bg-primary text-white py-2 rounded">
                    Active Plan
                  </button>
                ) : (
                  <button
                    onClick={handleSubscribe}
                    disabled={subscribing}
                    className="w-full bg-primary hover:bg-red-600 disabled:bg-gray-600 text-white py-2 rounded transition font-semibold"
                  >
                    {subscribing ? 'Processing...' : 'Upgrade to Premium'}
                  </button>
                )}
              </div>
            </div>

            {/* Features Comparison */}
            <div className="mt-16 bg-gray-800 rounded-lg p-8 card-shadow">
              <h3 className="text-2xl font-bold mb-8">Why Choose Premium?</h3>
              <div className="grid md:grid-cols-2 gap-8">
                {[
                  {
                    icon: '🎬',
                    title: 'Unlimited Content',
                    desc: 'Access our entire library of movies and music without restrictions',
                  },
                  {
                    icon: '🎧',
                    title: 'Superior Quality',
                    desc: 'Stream in up to 4K resolution for the best viewing experience',
                  },
                  {
                    icon: '📱',
                    title: 'Multi-Device Support',
                    desc: 'Watch on up to 4 devices simultaneously',
                  },
                  {
                    icon: '🚫',
                    title: 'No Ads',
                    desc: 'Enjoy uninterrupted streaming without advertisements',
                  },
                  {
                    icon: '💾',
                    title: 'Download Feature',
                    desc: 'Download content to watch offline anytime',
                  },
                  {
                    icon: '⭐',
                    title: 'Priority Support',
                    desc: 'Get exclusive customer support and early access to new features',
                  },
                ].map((feature, index) => (
                  <div key={index} className="flex gap-4">
                    <div className="text-3xl">{feature.icon}</div>
                    <div>
                      <h4 className="font-semibold mb-2">{feature.title}</h4>
                      <p className="text-gray-400 text-sm">{feature.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

import { redirect } from 'next/navigation';
import { getSession } from '../../../lib/auth';

export const metadata = { title: 'Subscription | SpotNet' };

export default async function SubscriptionPage({ params }) {
  const { username } = await params;
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.username !== username) redirect(`/subscription_page/${encodeURIComponent(session.username)}`);
  redirect('/dashboard');
}

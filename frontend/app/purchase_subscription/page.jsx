import { redirect } from 'next/navigation';
import { getSession } from '../../lib/auth';

export const metadata = { title: 'Subscription plans | SpotNet' };

export default async function PurchaseSubscriptionPage() {
  const session = await getSession();
  if (!session) redirect('/login?next=/purchase_subscription');
  redirect('/dashboard');
}

import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SubscriptionPlans } from '../../components/subscription-plans';
import { getSession } from '../../lib/auth';
import { getDb } from '../../lib/db';
import { getActiveSubscription } from '../../lib/users';

export const metadata = { title: 'Subscription plans | SpotNet' };

export default async function PurchaseSubscriptionPage() {
  const session = await getSession();
  if (!session) redirect('/login?next=/purchase_subscription');

  let plans = [];
  let activeSubscription = null;
  let unavailable = false;
  try {
    const db = await getDb();
    [plans, activeSubscription] = await Promise.all([
      db.collection('subscriptions').find({}, { projection: { _id: 0, id: 1, name: 1, description: 1, price: 1, duration_days: 1 } }).sort({ id: 1 }).toArray(),
      getActiveSubscription(session.user_id),
    ]);
  } catch {
    unavailable = true;
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-10 text-foreground">
      <header className="flex flex-col gap-3">
        <Link href="/dashboard" className="self-start text-sm text-muted-foreground underline underline-offset-4">Back to dashboard</Link>
        <p className="m-0 text-sm uppercase tracking-widest text-muted-foreground">SpotNet membership</p>
        <h1 className="m-0 text-left text-4xl font-semibold">Choose your subscription</h1>
        <p className="m-0 max-w-2xl leading-relaxed text-muted-foreground">Your subscription unlocks eligible movie and music playback. Plan and access information is loaded from the connected catalog.</p>
      </header>
      {activeSubscription && (
        <p className="rounded-lg border border-border bg-card p-4" role="status">
          You already have an active subscription through {new Date(activeSubscription.end_date).toLocaleDateString()}.
        </p>
      )}
      {unavailable ? (
        <p className="rounded-lg border border-border bg-card p-5" role="status">Subscription data is unavailable. Connect the configured MongoDB database to load current plans.</p>
      ) : (
        <SubscriptionPlans plans={plans} activeSubscription={Boolean(activeSubscription)} />
      )}
      <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">Paid checkout is intentionally disabled until a payment provider can verify payment. SpotNet will not issue paid access without a verified transaction.</p>
    </main>
  );
}

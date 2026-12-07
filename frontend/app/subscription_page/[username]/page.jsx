import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '../../../lib/auth';
import { getDb } from '../../../lib/db';

export const metadata = { title: 'Subscription | SpotNet' };

export default async function SubscriptionPage({ params }) {
  const { username } = await params;
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.username !== username) redirect(`/subscription_page/${encodeURIComponent(session.username)}`);

  let current = null;
  let history = [];
  let unavailable = false;
  try {
    const db = await getDb();
    const records = await db.collection('user_subscriptions').aggregate([
      { $match: { user_id: session.user_id } },
      { $lookup: { from: 'subscriptions', localField: 'subscription_id', foreignField: 'id', as: 'plan' } },
      { $unwind: { path: '$plan', preserveNullAndEmptyArrays: true } },
      { $sort: { end_date: -1 } },
      { $project: { _id: 0, id: 1, start_date: 1, end_date: 1, name: '$plan.name', price: '$plan.price', duration_days: '$plan.duration_days' } },
    ]).toArray();
    const now = Date.now();
    current = records.find((record) => new Date(record.end_date).getTime() >= now) || null;
    history = records.filter((record) => record !== current);
  } catch {
    unavailable = true;
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-8 px-4 py-10 text-foreground">
      <header className="flex flex-col gap-3">
        <Link href="/dashboard" className="self-start text-sm text-muted-foreground underline underline-offset-4">Back to dashboard</Link>
        <p className="m-0 text-sm uppercase tracking-widest text-muted-foreground">Account</p>
        <h1 className="m-0 text-left text-4xl font-semibold">Subscription</h1>
      </header>
      {unavailable ? <p className="rounded-lg border border-border bg-card p-5">Subscription history is unavailable right now.</p> : (
        <>
          <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5" aria-labelledby="current-heading">
            <h2 id="current-heading" className="m-0 text-xl font-semibold">Current plan</h2>
            {current ? <p className="m-0 leading-relaxed">{current.name || 'Subscription'} · active through {new Date(current.end_date).toLocaleDateString()}</p> : <p className="m-0 text-muted-foreground">No active subscription.</p>}
            <Link className="self-start rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground" href="/purchase_subscription">View plans</Link>
          </section>
          <section className="flex flex-col gap-3" aria-labelledby="history-heading">
            <h2 id="history-heading" className="text-xl font-semibold">Past subscriptions</h2>
            {history.length === 0 ? <p className="text-muted-foreground">No past subscriptions.</p> : (
              <ul className="flex list-none flex-col gap-3 p-0">
                {history.map((record) => <li className="rounded-lg border border-border bg-card p-4" key={record.id}>{record.name || 'Subscription'} · {new Date(record.start_date).toLocaleDateString()} – {new Date(record.end_date).toLocaleDateString()}</li>)}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}

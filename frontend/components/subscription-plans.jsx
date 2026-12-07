'use client';

import { useState } from 'react';

export function SubscriptionPlans({ plans, activeSubscription }) {
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(null);

  async function selectPlan(planId) {
    setPending(planId);
    setMessage('');
    try {
      const response = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription_id: planId }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(result.error || 'This plan could not be activated.');
        return;
      }
      window.location.assign(result.redirectTo || '/dashboard');
    } catch {
      setMessage('Subscription service is temporarily unavailable.');
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="flex flex-col gap-5" aria-labelledby="plans-heading">
      <h2 id="plans-heading" className="text-2xl font-semibold">Available plans</h2>
      {plans.length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-5 text-muted-foreground">No subscription plans are currently available.</p>
      ) : (
        <ul className="grid list-none gap-4 p-0 sm:grid-cols-2">
          {plans.map((plan) => {
            const isFree = Number(plan.price) === 0;
            return (
              <li key={plan.id} className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5 text-card-foreground">
                <div className="flex flex-col gap-2">
                  <h3 className="m-0 text-xl font-semibold">{plan.name || 'Subscription plan'}</h3>
                  <p className="m-0 leading-relaxed text-muted-foreground">{plan.description || 'Access to SpotNet movies and music.'}</p>
                </div>
                <p className="m-0 text-2xl font-semibold">{Number.isFinite(Number(plan.price)) ? `$${Number(plan.price).toFixed(2)}` : 'Price unavailable'} <span className="text-sm font-normal text-muted-foreground">/ {plan.duration_days} days</span></p>
                {activeSubscription ? (
                  <button className="self-start rounded-md border border-border px-4 py-2 text-muted-foreground" type="button" disabled>Current subscription active</button>
                ) : isFree ? (
                  <button className="self-start rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-60" type="button" onClick={() => selectPlan(plan.id)} disabled={pending !== null}>
                    {pending === plan.id ? 'Activating…' : 'Activate free plan'}
                  </button>
                ) : (
                  <p className="m-0 text-sm text-muted-foreground">Paid checkout is unavailable until a payment provider is configured. No charge or access grant will be simulated.</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {message && <p className="rounded-md border border-border bg-card p-3" role="status">{message}</p>}
    </section>
  );
}

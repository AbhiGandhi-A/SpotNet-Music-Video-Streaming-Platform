import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/auth';
import { getDb } from '../../../lib/db';
import { nextSequence } from '../../../lib/users';

export async function POST(request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Sign in to activate a plan.' }, { status: 401 });

    const body = await request.json().catch(() => null);
    const subscriptionId = Number(body?.subscription_id);
    if (!Number.isSafeInteger(subscriptionId) || subscriptionId <= 0) {
      return NextResponse.json({ error: 'Choose a valid subscription plan.' }, { status: 400 });
    }

    const db = await getDb();
    const plan = await db.collection('subscriptions').findOne({ id: subscriptionId });
    if (!plan) return NextResponse.json({ error: 'Subscription plan not found.' }, { status: 404 });

    const price = Number(plan.price);
    const durationDays = Number(plan.duration_days);
    if (!Number.isFinite(price) || price < 0 || !Number.isSafeInteger(durationDays) || durationDays < 1 || durationDays > 3650) {
      return NextResponse.json({ error: 'This subscription plan is not configured correctly.' }, { status: 409 });
    }
    if (price !== 0) {
      return NextResponse.json({ error: 'Paid checkout is not configured. No payment or subscription was created.' }, { status: 409 });
    }

    const now = new Date();
    const existing = await db.collection('user_subscriptions').findOne({ user_id: session.user_id, end_date: { $gte: now } });
    if (existing) return NextResponse.json({ error: 'You already have an active subscription.' }, { status: 409 });

    const record = {
      _id: `free-subscription:${session.user_id}`,
      id: await nextSequence('user_subscriptions'),
      user_id: session.user_id,
      subscription_id: plan.id,
      start_date: now,
      end_date: new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000),
    };
    const renewed = await db.collection('user_subscriptions').replaceOne(
      { _id: record._id, end_date: { $lt: now } }, record,
    );
    if (renewed.modifiedCount !== 1) {
      const current = await db.collection('user_subscriptions').findOne({ _id: record._id });
      if (current) return NextResponse.json({ error: 'You already have an active subscription.' }, { status: 409 });
      try {
        await db.collection('user_subscriptions').insertOne(record);
      } catch (error) {
        if (error?.code === 11000) return NextResponse.json({ error: 'You already have an active subscription.' }, { status: 409 });
        throw error;
      }
    }

    return NextResponse.json({ redirectTo: `/subscription_page/${encodeURIComponent(session.username)}` }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Subscription service is temporarily unavailable.' }, { status: 503 });
  }
}

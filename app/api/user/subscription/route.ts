import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, getNextSequence } from '@/lib/db';
import { getSession } from '@/lib/session';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await getDatabase();
    const subscriptionsCol = db.collection('user_subscriptions');

    const subscription = await subscriptionsCol.findOne({
      user_id: session.user.user_id,
    });

    return NextResponse.json({
      subscription: subscription
        ? {
            planType: subscription.plan_type,
            startDate: subscription.start_date,
            endDate: subscription.end_date,
            status: subscription.status,
          }
        : null,
    });
  } catch (error) {
    console.error('Get subscription error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch subscription' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { planType } = await request.json();

    if (!planType) {
      return NextResponse.json(
        { error: 'Plan type is required' },
        { status: 400 }
      );
    }

    const db = await getDatabase();
    const subscriptionsCol = db.collection('user_subscriptions');
    const usersCol = db.collection('users');

    const subscriptionId = await getNextSequence('user_subscriptions');

    // Create subscription (valid for 30 days)
    const startDate = new Date();
    const endDate = new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000);

    const newSubscription = {
      id: subscriptionId,
      user_id: session.user.user_id,
      plan_type: planType,
      price: planType === 'premium' ? 9.99 : 0,
      start_date: startDate,
      end_date: endDate,
      status: 'active',
      created_at: new Date(),
    };

    await subscriptionsCol.insertOne(newSubscription);

    // Update user subscription status
    await usersCol.updateOne(
      { id: session.user.user_id },
      {
        $set: {
          subscription_status: 'premium',
          subscription_expiry: endDate,
        },
      }
    );

    return NextResponse.json(
      {
        message: 'Subscription created successfully',
        subscription: newSubscription,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create subscription error:', error);
    return NextResponse.json(
      { error: 'Failed to create subscription' },
      { status: 500 }
    );
  }
}

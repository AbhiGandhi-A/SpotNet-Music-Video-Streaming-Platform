import { NextResponse } from 'next/server';
import { getSession } from '../../../../../lib/auth';
import { getDb } from '../../../../../lib/db';
import { nextSequence } from '../../../../../lib/users';

const positiveId = (value) => { const id = Number(value); return Number.isSafeInteger(id) && id > 0 ? id : null; };

export async function PATCH(request, { params }) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const id = positiveId((await params).id);
    const body = await request.json().catch(() => null);
    const action = body?.action;
    if (!id || !['accept', 'reject', 'leave', 'close'].includes(action)) return NextResponse.json({ error: 'Invalid room action.' }, { status: 400 });

    const db = await getDb();
    const session = await db.collection('movie_sessions').findOne({ id });
    if (!session) return NextResponse.json({ error: 'Watch session not found.' }, { status: 404 });

    if (action === 'accept' || action === 'reject') {
      if (session.receiver_id !== user.user_id || session.status !== 'pending') return NextResponse.json({ error: 'This invitation is no longer available.' }, { status: 403 });
      if (action === 'accept') {
        const subscription = await db.collection('user_subscriptions').findOne({ user_id: user.user_id, end_date: { $gte: new Date() } }, { projection: { id: 1 } });
        if (!subscription) return NextResponse.json({ error: 'An active subscription is required to join this watch session.' }, { status: 403 });
        const existing = await db.collection('movie_participants').findOne({ session_id: id, user_id: user.user_id }, { projection: { id: 1 } });
        if (!existing) await db.collection('movie_participants').insertOne({ id: await nextSequence('movie_participants'), session_id: id, user_id: user.user_id, role: 'participant', joined_at: new Date() });
        await db.collection('movie_sessions').updateOne({ id, receiver_id: user.user_id, status: 'pending' }, { $set: { status: 'active', accepted_at: new Date(), last_active_at: new Date() } });
        await db.collection('movie_rooms').updateOne({ id: session.room_id }, { $set: { status: 'active' } });
        await db.collection('notifications').deleteMany({ user_id: user.user_id, related_id: id, notification_type: 'movie_invitation' });
        await db.collection('notifications').insertOne({ id: await nextSequence('notifications'), user_id: session.sender_id, message: `${user.username} accepted your Watch Together invitation.`, notification_type: 'movie_invitation_accepted', related_id: id, created_at: new Date(), read: false });
      } else {
        await db.collection('movie_sessions').updateOne({ id, receiver_id: user.user_id, status: 'pending' }, { $set: { status: 'rejected', rejected_at: new Date() } });
        await db.collection('movie_rooms').updateOne({ id: session.room_id }, { $set: { status: 'closed', closed_at: new Date() } });
        await db.collection('notifications').deleteMany({ user_id: user.user_id, related_id: id, notification_type: 'movie_invitation' });
      }
      return NextResponse.json({ status: action === 'accept' ? 'active' : 'rejected' });
    }

    if (action === 'close') {
      if (session.sender_id !== user.user_id) return NextResponse.json({ error: 'Only the host can close this room.' }, { status: 403 });
      await db.collection('movie_sessions').updateOne({ id, sender_id: user.user_id }, { $set: { status: 'closed', closed_at: new Date() } });
      await db.collection('movie_rooms').updateOne({ id: session.room_id }, { $set: { status: 'closed', closed_at: new Date() } });
      await db.collection('movie_participants').deleteMany({ session_id: id });
      return NextResponse.json({ status: 'closed' });
    }

    const participant = await db.collection('movie_participants').findOne({ session_id: id, user_id: user.user_id }, { projection: { id: 1 } });
    if (!participant) return NextResponse.json({ error: 'You are not a participant in this room.' }, { status: 403 });
    if (session.sender_id === user.user_id) {
      await db.collection('movie_sessions').updateOne({ id, sender_id: user.user_id }, { $set: { status: 'closed', closed_at: new Date() } });
      await db.collection('movie_rooms').updateOne({ id: session.room_id }, { $set: { status: 'closed', closed_at: new Date() } });
      await db.collection('movie_participants').deleteMany({ session_id: id });
      return NextResponse.json({ status: 'closed' });
    }
    await db.collection('movie_participants').deleteOne({ session_id: id, user_id: user.user_id });
    return NextResponse.json({ status: 'left' });
  } catch {
    return NextResponse.json({ error: 'Watch Together is temporarily unavailable.' }, { status: 503 });
  }
}

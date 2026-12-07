import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/auth';
import { getDb } from '../../../lib/db';

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const db = await getDb();
    const notifications = await db.collection('notifications').find({ user_id: session.user_id }, { projection: { _id: 0, id: 1, message: 1, notification_type: 1, related_id: 1, created_at: 1, read: 1 } }).sort({ created_at: -1 }).limit(100).toArray();
    return NextResponse.json({ notifications });
  } catch {
    return NextResponse.json({ error: 'Notifications are temporarily unavailable.' }, { status: 503 });
  }
}

export async function PATCH(request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const body = await request.json().catch(() => null);
    const db = await getDb();
    if (body?.all === true) {
      const result = await db.collection('notifications').updateMany({ user_id: session.user_id, read: { $ne: true } }, { $set: { read: true, read_at: new Date() } });
      return NextResponse.json({ updated: result.modifiedCount });
    }
    const id = Number(body?.id);
    if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: 'Choose a valid notification.' }, { status: 400 });
    const result = await db.collection('notifications').updateOne({ id, user_id: session.user_id }, { $set: { read: true, read_at: new Date() } });
    if (!result.matchedCount) return NextResponse.json({ error: 'Notification not found.' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Notifications are temporarily unavailable.' }, { status: 503 });
  }
}

import { createHmac } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/auth';

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    const secret = process.env.SECRET_KEY;
    if (!secret) return NextResponse.json({ error: 'Realtime authentication is not configured.' }, { status: 503 });
    const body = Buffer.from(JSON.stringify({ appUserId: session.user_id, expiresAt: Math.floor(Date.now() / 1000) + 300 })).toString('base64url');
    const signature = createHmac('sha256', secret).update(body).digest('base64url');
    return NextResponse.json({ token: `${body}.${signature}`, expiresIn: 300 }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Realtime authentication is temporarily unavailable.' }, { status: 503 });
  }
}

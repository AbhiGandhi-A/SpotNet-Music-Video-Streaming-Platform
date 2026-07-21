import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getDatabase } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();

    if (!session.user) {
      return NextResponse.json({ isAdmin: false });
    }

    const db = await getDatabase();
    const usersCol = db.collection('users');

    const user = await usersCol.findOne({ id: session.user.user_id });

    return NextResponse.json({
      isAdmin: user?.is_admin || false,
    });
  } catch (error) {
    return NextResponse.json({ isAdmin: false });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || '';

    if (query.length < 2) {
      return NextResponse.json({ users: [] });
    }

    const db = await getDatabase();
    const usersCol = db.collection('users');

    const users = await usersCol
      .find({
        $or: [
          { username: { $regex: query, $options: 'i' } },
          { full_name: { $regex: query, $options: 'i' } },
        ],
      })
      .limit(10)
      .toArray();

    return NextResponse.json({
      users: users.map((u: any) => ({
        id: u.id,
        username: u.username,
        fullName: u.full_name,
        profilePic: u.profile_pic,
      })),
    });
  } catch (error) {
    console.error('Search users error:', error);
    return NextResponse.json(
      { error: 'Failed to search users' },
      { status: 500 }
    );
  }
}

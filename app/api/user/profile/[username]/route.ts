import { NextRequest, NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: { username: string } }
) {
  try {
    const db = await getDatabase();
    const usersCol = db.collection('users');
    const playlistsCol = db.collection('playlists');

    const user = await usersCol.findOne({ username: params.username });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    const publicPlaylists = await playlistsCol
      .find({
        user_id: user.id,
        is_public: true,
      })
      .toArray();

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        profilePic: user.profile_pic,
        region: user.region,
        createdAt: user.created_at,
      },
      playlists: publicPlaylists.map((p: any) => ({
        id: p.id,
        name: p.name,
        description: p.description,
      })),
    });
  } catch (error) {
    console.error('Get profile error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch profile' },
      { status: 500 }
    );
  }
}

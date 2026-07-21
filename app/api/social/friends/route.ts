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
    const friendsCol = db.collection('friends');
    const usersCol = db.collection('users');

    const friendships = await friendsCol
      .find({
        $or: [{ user_id: session.user.user_id }, { friend_id: session.user.user_id }],
      })
      .toArray();

    const friendIds = friendships.map((f: any) =>
      f.user_id === session.user.user_id ? f.friend_id : f.user_id
    );

    const friends = await usersCol
      .find({ id: { $in: friendIds } })
      .toArray();

    return NextResponse.json({
      friends: friends.map((f: any) => ({
        id: f.id,
        username: f.username,
        fullName: f.full_name,
        profilePic: f.profile_pic,
      })),
    });
  } catch (error) {
    console.error('Get friends error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch friends' },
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

    const { friendId } = await request.json();

    if (!friendId) {
      return NextResponse.json(
        { error: 'Friend ID is required' },
        { status: 400 }
      );
    }

    const db = await getDatabase();
    const friendsCol = db.collection('friends');

    // Check if already friends
    const existing = await friendsCol.findOne({
      $or: [
        { user_id: session.user.user_id, friend_id: friendId },
        { user_id: friendId, friend_id: session.user.user_id },
      ],
    });

    if (existing) {
      return NextResponse.json(
        { error: 'Already friends' },
        { status: 409 }
      );
    }

    const friendshipId = await getNextSequence('friends');

    const newFriendship = {
      id: friendshipId,
      user_id: session.user.user_id,
      friend_id: friendId,
      created_at: new Date(),
    };

    await friendsCol.insertOne(newFriendship);

    return NextResponse.json(
      { message: 'Friend added successfully' },
      { status: 201 }
    );
  } catch (error) {
    console.error('Add friend error:', error);
    return NextResponse.json(
      { error: 'Failed to add friend' },
      { status: 500 }
    );
  }
}

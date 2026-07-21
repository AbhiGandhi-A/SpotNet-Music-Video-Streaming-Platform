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
    const playlistsCol = db.collection('playlists');

    const playlists = await playlistsCol
      .find({ user_id: session.user.user_id })
      .sort({ created_at: -1 })
      .toArray();

    return NextResponse.json({
      playlists: playlists.map((p: any) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        coverImage: p.cover_image,
        isPublic: p.is_public,
      })),
    });
  } catch (error) {
    console.error('Get playlists error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch playlists' },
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

    const { name, description } = await request.json();

    if (!name) {
      return NextResponse.json(
        { error: 'Playlist name is required' },
        { status: 400 }
      );
    }

    const db = await getDatabase();
    const playlistsCol = db.collection('playlists');

    const playlistId = await getNextSequence('playlists');

    const newPlaylist = {
      id: playlistId,
      user_id: session.user.user_id,
      name,
      description: description || '',
      cover_image: '/default-playlist.png',
      is_public: false,
      created_at: new Date(),
      updated_at: new Date(),
    };

    await playlistsCol.insertOne(newPlaylist);

    return NextResponse.json(
      {
        message: 'Playlist created',
        playlist: {
          id: playlistId,
          name,
          description,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create playlist error:', error);
    return NextResponse.json(
      { error: 'Failed to create playlist' },
      { status: 500 }
    );
  }
}

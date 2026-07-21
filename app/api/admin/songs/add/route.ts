import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, getNextSequence } from '@/lib/db';
import { getSession } from '@/lib/session';

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await getDatabase();
    const usersCol = db.collection('users');

    // Check if user is admin
    const user = await usersCol.findOne({ id: session.user.user_id });
    if (!user?.is_admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const {
      title,
      artist,
      album,
      coverImage,
      audioUrl,
      duration,
      genre,
      isPremium,
    } = await request.json();

    if (!title || !artist || !audioUrl) {
      return NextResponse.json(
        { error: 'Title, artist, and audio URL are required' },
        { status: 400 }
      );
    }

    const songsCol = db.collection('songs');
    const songId = await getNextSequence('songs');

    const newSong = {
      id: songId,
      title,
      artist,
      album: album || '',
      cover_image: coverImage || '/default-cover.png',
      audio_url: audioUrl,
      duration: duration || 0,
      genre: genre || 'General',
      release_date: new Date(),
      region: 'US',
      is_premium: isPremium || false,
      created_at: new Date(),
      updated_at: new Date(),
    };

    await songsCol.insertOne(newSong);

    return NextResponse.json(
      {
        message: 'Song added successfully',
        song: newSong,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Add song error:', error);
    return NextResponse.json(
      { error: 'Failed to add song' },
      { status: 500 }
    );
  }
}

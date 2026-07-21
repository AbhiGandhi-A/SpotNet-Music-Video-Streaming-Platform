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
      description,
      thumbnail,
      videoUrl,
      duration,
      category,
      language,
      isPremium,
    } = await request.json();

    if (!title || !videoUrl) {
      return NextResponse.json(
        { error: 'Title and video URL are required' },
        { status: 400 }
      );
    }

    const moviesCol = db.collection('movies');
    const movieId = await getNextSequence('movies');

    const newMovie = {
      id: movieId,
      title,
      description: description || '',
      thumbnail: thumbnail || '/default-movie.png',
      video_url: videoUrl,
      duration: duration || 0,
      release_date: new Date(),
      region: 'US',
      category: category || 'General',
      language: language || 'English',
      is_live: false,
      is_premium: isPremium || false,
      created_at: new Date(),
      updated_at: new Date(),
    };

    await moviesCol.insertOne(newMovie);

    return NextResponse.json(
      {
        message: 'Movie added successfully',
        movie: newMovie,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Add movie error:', error);
    return NextResponse.json(
      { error: 'Failed to add movie' },
      { status: 500 }
    );
  }
}

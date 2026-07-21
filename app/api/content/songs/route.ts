import { NextRequest, NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const genre = searchParams.get('genre');
    const search = searchParams.get('search');

    const db = await getDatabase();
    const songsCol = db.collection('songs');

    // Build filter
    let filter: any = {};
    if (genre) filter.genre = genre;
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { artist: { $regex: search, $options: 'i' } },
        { album: { $regex: search, $options: 'i' } },
      ];
    }

    // Get total count
    const total = await songsCol.countDocuments(filter);

    // Fetch songs
    const songs = await songsCol
      .find(filter)
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ created_at: -1 })
      .toArray();

    return NextResponse.json({
      songs: songs.map((s: any) => ({
        id: s.id,
        title: s.title,
        artist: s.artist,
        album: s.album,
        coverImage: s.cover_image,
        duration: s.duration,
        genre: s.genre,
        isPremium: s.is_premium,
      })),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get songs error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch songs' },
      { status: 500 }
    );
  }
}

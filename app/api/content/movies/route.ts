import { NextRequest, NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '12');
    const category = searchParams.get('category');
    const search = searchParams.get('search');

    const db = await getDatabase();
    const moviesCol = db.collection('movies');

    // Build filter
    let filter: any = {};
    if (category) filter.category = category;
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    // Get total count
    const total = await moviesCol.countDocuments(filter);

    // Fetch movies
    const movies = await moviesCol
      .find(filter)
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ created_at: -1 })
      .toArray();

    return NextResponse.json({
      movies: movies.map((m: any) => ({
        id: m.id,
        title: m.title,
        description: m.description,
        thumbnail: m.thumbnail,
        duration: m.duration,
        releaseDate: m.release_date,
        category: m.category,
        isPremium: m.is_premium,
      })),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get movies error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch movies' },
      { status: 500 }
    );
  }
}

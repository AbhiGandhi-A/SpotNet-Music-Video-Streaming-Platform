import { NextRequest, NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const movieId = parseInt(params.id);

    const db = await getDatabase();
    const moviesCol = db.collection('movies');
    const ratingsCol = db.collection('ratings');
    const commentsCol = db.collection('comments');

    // Get movie
    const movie = await moviesCol.findOne({ id: movieId });

    if (!movie) {
      return NextResponse.json(
        { error: 'Movie not found' },
        { status: 404 }
      );
    }

    // Get ratings
    const ratings = await ratingsCol
      .find({ content_id: movieId, content_type: 'movie' })
      .toArray();

    const avgRating = ratings.length > 0
      ? (ratings.reduce((sum: number, r: any) => sum + r.rating, 0) / ratings.length)
      : 0;

    // Get comments
    const comments = await commentsCol
      .find({ content_id: movieId, content_type: 'movie' })
      .sort({ created_at: -1 })
      .limit(10)
      .toArray();

    return NextResponse.json({
      movie: {
        id: movie.id,
        title: movie.title,
        description: movie.description,
        thumbnail: movie.thumbnail,
        videoUrl: movie.video_url,
        duration: movie.duration,
        releaseDate: movie.release_date,
        category: movie.category,
        language: movie.language,
        isPremium: movie.is_premium,
        isLive: movie.is_live,
        rating: avgRating,
        ratingCount: ratings.length,
        comments: comments.map((c: any) => ({
          id: c.id,
          userId: c.user_id,
          text: c.text,
          createdAt: c.created_at,
        })),
      },
    });
  } catch (error) {
    console.error('Get movie details error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch movie details' },
      { status: 500 }
    );
  }
}

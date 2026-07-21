import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, getNextSequence } from '@/lib/db';
import { getSession } from '@/lib/session';

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { contentId, contentType, rating } = await request.json();

    if (!contentId || !contentType || !rating) {
      return NextResponse.json(
        { error: 'Content ID, type, and rating are required' },
        { status: 400 }
      );
    }

    if (rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: 'Rating must be between 1 and 5' },
        { status: 400 }
      );
    }

    const db = await getDatabase();
    const ratingsCol = db.collection('ratings');

    // Check if user already rated this content
    const existingRating = await ratingsCol.findOne({
      user_id: session.user.user_id,
      content_id: contentId,
      content_type: contentType,
    });

    if (existingRating) {
      // Update existing rating
      await ratingsCol.updateOne(
        { _id: existingRating._id },
        { $set: { rating } }
      );
    } else {
      // Create new rating
      const ratingId = await getNextSequence('ratings');

      const newRating = {
        id: ratingId,
        user_id: session.user.user_id,
        content_id: contentId,
        content_type: contentType,
        rating,
        created_at: new Date(),
      };

      await ratingsCol.insertOne(newRating);
    }

    return NextResponse.json({
      message: 'Rating saved successfully',
    });
  } catch (error) {
    console.error('Rate content error:', error);
    return NextResponse.json(
      { error: 'Failed to rate content' },
      { status: 500 }
    );
  }
}

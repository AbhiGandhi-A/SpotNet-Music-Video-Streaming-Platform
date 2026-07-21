import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, getNextSequence } from '@/lib/db';
import { getSession } from '@/lib/session';

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { contentId, contentType, text } = await request.json();

    if (!contentId || !contentType || !text) {
      return NextResponse.json(
        { error: 'Content ID, type, and text are required' },
        { status: 400 }
      );
    }

    if (text.trim().length === 0 || text.length > 500) {
      return NextResponse.json(
        { error: 'Comment must be between 1 and 500 characters' },
        { status: 400 }
      );
    }

    const db = await getDatabase();
    const commentsCol = db.collection('comments');

    const commentId = await getNextSequence('comments');

    const newComment = {
      id: commentId,
      user_id: session.user.user_id,
      content_id: contentId,
      content_type: contentType,
      text: text.trim(),
      created_at: new Date(),
    };

    await commentsCol.insertOne(newComment);

    return NextResponse.json(
      {
        message: 'Comment posted successfully',
        comment: newComment,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Post comment error:', error);
    return NextResponse.json(
      { error: 'Failed to post comment' },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import { upsertUserActivity } from '../../../../../lib/activity';
import { getSession } from '../../../../../lib/auth';
import { getDb, nextSequence } from '../../../../../lib/db';

const MAX_COMMENT_LENGTH = 1000;

export async function POST(request, { params }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Log in to comment.' }, { status: 401 });
  }

  const { id } = await params;
  const movieId = Number(id);
  const body = await request.json().catch(() => null);
  const text = typeof body?.comment === 'string' ? body.comment.trim() : '';
  if (!Number.isInteger(movieId) || !text || text.length > MAX_COMMENT_LENGTH) {
    return NextResponse.json(
      { error: `Write a comment up to ${MAX_COMMENT_LENGTH} characters.` },
      { status: 400 },
    );
  }

  const db = await getDb();
  const movie = await db.collection('movies').findOne({ id: movieId }, { projection: { _id: 1 } });
  if (!movie) {
    return NextResponse.json({ error: 'Movie not found' }, { status: 404 });
  }

  await db.collection('comments').insertOne({
    id: await nextSequence(db, 'comments'),
    movie_id: movieId,
    user_id: session.user_id,
    comment: text,
    timestamp: new Date(),
  });
  await upsertUserActivity(db, { userId: session.user_id, movieId, activityType: 'comment' });

  return NextResponse.json({ ok: true });
}
